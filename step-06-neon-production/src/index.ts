import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import postgres from "postgres";
import {
  migrate, getUserByEmail, createUser, createTenant, createToken,
  getToken, getUserById, createAuthCode, consumeAuthCode, createClient, getClient,
} from "./db.js";
import {
  hashPassword, verifyPassword, generateId, generateToken,
  getAuthMetadata, loginPage, signupPage,
} from "./auth.js";

interface Env {
  DB: D1Database;
  HYPERDRIVE: { connectionString: string };
  NEON_URL: string;
}

interface UserContext {
  userId: string;
  tenantId: string;
  role: "member" | "admin";
  email: string;
}

async function authenticate(request: Request, env: Env): Promise<UserContext | null> {
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const tokenId = auth.slice(7);
  const token = await getToken(env.DB, tokenId);
  if (!token || token.expires_at < Date.now()) return null;
  const user = await getUserById(env.DB, token.user_id);
  if (!user) return null;
  return { userId: user.id, tenantId: user.tenant_id, role: user.role as "member" | "admin", email: user.email };
}

// Sets app.tenant_id for one transaction so RLS policies always see the right company.
// Every database tool call must go through this helper.
async function forTenant<T>(
  sql: postgres.Sql,
  tenantId: string,
  fn: (tx: postgres.TransactionSql) => Promise<T>
): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

async function ensureSeedData(tx: postgres.TransactionSql, tenantId: string) {
  const [row] = await tx`SELECT COUNT(*)::int AS count FROM customers`;
  if (row.count > 0) return;

  await tx`INSERT INTO categories (org_id, name) VALUES
    (${tenantId}, 'Electronics'), (${tenantId}, 'Furniture'), (${tenantId}, 'Stationery')
    ON CONFLICT DO NOTHING`;

  const cats = await tx`SELECT id, name FROM categories`;
  const elec = cats.find((c: { id: number; name: string }) => c.name === "Electronics")!;
  const furn = cats.find((c: { id: number; name: string }) => c.name === "Furniture")!;
  const stat = cats.find((c: { id: number; name: string }) => c.name === "Stationery")!;

  await tx`INSERT INTO products (org_id, name, category_id, unit_price) VALUES
    (${tenantId}, 'Laptop', ${elec.id}, 85000),
    (${tenantId}, 'Phone', ${elec.id}, 45000),
    (${tenantId}, 'Office Chair', ${furn.id}, 15000),
    (${tenantId}, 'Desk', ${furn.id}, 25000),
    (${tenantId}, 'Notebook Pack', ${stat.id}, 500)`;

  await tx`INSERT INTO customers (org_id, name, email, city) VALUES
    (${tenantId}, 'Karachi Foods', 'ali@karachifoods.com', 'Karachi'),
    (${tenantId}, 'Lahore Traders', 'sara@lahoretraders.com', 'Lahore'),
    (${tenantId}, 'Islamabad Corp', 'ahmed@islamabadcorp.com', 'Islamabad')`;

  const prods = await tx`SELECT id, name, unit_price FROM products`;
  const laptop = prods.find((p: { id: number; name: string; unit_price: number }) => p.name === "Laptop")!;
  const phone = prods.find((p: { id: number; name: string; unit_price: number }) => p.name === "Phone")!;
  const chair = prods.find((p: { id: number; name: string; unit_price: number }) => p.name === "Office Chair")!;
  const notebook = prods.find((p: { id: number; name: string; unit_price: number }) => p.name === "Notebook Pack")!;

  const custs = await tx`SELECT id, name FROM customers`;
  const karachi = custs.find((c: { id: number; name: string }) => c.name === "Karachi Foods")!;
  const lahore = custs.find((c: { id: number; name: string }) => c.name === "Lahore Traders")!;
  const islamabad = custs.find((c: { id: number; name: string }) => c.name === "Islamabad Corp")!;

  const ords = await tx`
    INSERT INTO orders (org_id, customer_id, order_date) VALUES
      (${tenantId}, ${karachi.id}, '2026-10-01'),
      (${tenantId}, ${karachi.id}, '2026-11-15'),
      (${tenantId}, ${lahore.id}, '2026-10-20'),
      (${tenantId}, ${islamabad.id}, '2026-11-01')
    RETURNING id`;

  await tx`INSERT INTO order_items (order_id, product_id, quantity, unit_price_at_sale) VALUES
    (${ords[0].id}, ${laptop.id}, 2, ${laptop.unit_price}),
    (${ords[0].id}, ${notebook.id}, 10, ${notebook.unit_price}),
    (${ords[1].id}, ${phone.id}, 3, ${phone.unit_price}),
    (${ords[2].id}, ${chair.id}, 5, ${chair.unit_price}),
    (${ords[3].id}, ${laptop.id}, 1, ${laptop.unit_price}),
    (${ords[3].id}, ${phone.id}, 2, ${phone.unit_price})`;
}

const BUSINESS_QUESTIONS = [
  "monthly_revenue", "top_products", "best_customers",
  "revenue_by_category", "orders_per_customer", "average_order_value",
  "products_never_ordered", "revenue_by_city", "top_products_this_month", "total_sales_summary",
] as const;
type BusinessQuestion = typeof BUSINESS_QUESTIONS[number];

async function runBusinessQuestion(tx: postgres.TransactionSql, tenantId: string, question: BusinessQuestion) {
  switch (question) {
    case "monthly_revenue":
      return tx`
        SELECT TO_CHAR(o.order_date, 'YYYY-MM') AS month, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM orders o JOIN order_items oi ON oi.order_id = o.id
        WHERE o.org_id = ${tenantId}
        GROUP BY month ORDER BY month DESC LIMIT 12`;
    case "top_products":
      return tx`
        SELECT p.name, SUM(oi.quantity) AS units_sold, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM order_items oi JOIN products p ON p.id = oi.product_id
        JOIN orders o ON o.id = oi.order_id WHERE o.org_id = ${tenantId}
        GROUP BY p.name ORDER BY revenue DESC LIMIT 10`;
    case "best_customers":
      return tx`
        SELECT c.name, c.city, SUM(oi.quantity * oi.unit_price_at_sale) AS total_spent
        FROM customers c JOIN orders o ON o.customer_id = c.id
        JOIN order_items oi ON oi.order_id = o.id WHERE o.org_id = ${tenantId}
        GROUP BY c.name, c.city ORDER BY total_spent DESC LIMIT 10`;
    case "revenue_by_category":
      return tx`
        SELECT cat.name AS category, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM categories cat JOIN products p ON p.category_id = cat.id
        JOIN order_items oi ON oi.product_id = p.id
        JOIN orders o ON o.id = oi.order_id WHERE o.org_id = ${tenantId}
        GROUP BY cat.name ORDER BY revenue DESC`;
    case "orders_per_customer":
      return tx`
        SELECT c.name, COUNT(DISTINCT o.id)::int AS order_count
        FROM customers c JOIN orders o ON o.customer_id = c.id
        WHERE o.org_id = ${tenantId} GROUP BY c.name ORDER BY order_count DESC`;
    case "average_order_value":
      return tx`
        SELECT ROUND(AVG(order_total), 2) AS avg_order_value
        FROM (SELECT o.id, SUM(oi.quantity * oi.unit_price_at_sale) AS order_total
              FROM orders o JOIN order_items oi ON oi.order_id = o.id
              WHERE o.org_id = ${tenantId} GROUP BY o.id) t`;
    case "products_never_ordered":
      return tx`
        SELECT p.name FROM products p
        WHERE p.org_id = ${tenantId}
        AND p.id NOT IN (
          SELECT DISTINCT oi.product_id FROM order_items oi
          JOIN orders o ON o.id = oi.order_id WHERE o.org_id = ${tenantId})`;
    case "revenue_by_city":
      return tx`
        SELECT c.city, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM customers c JOIN orders o ON o.customer_id = c.id
        JOIN order_items oi ON oi.order_id = o.id WHERE o.org_id = ${tenantId}
        GROUP BY c.city ORDER BY revenue DESC`;
    case "top_products_this_month":
      return tx`
        SELECT p.name, SUM(oi.quantity)::int AS units_sold
        FROM order_items oi JOIN products p ON p.id = oi.product_id
        JOIN orders o ON o.id = oi.order_id
        WHERE o.org_id = ${tenantId}
          AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE)
        GROUP BY p.name ORDER BY units_sold DESC LIMIT 5`;
    case "total_sales_summary":
      return tx`
        SELECT COUNT(DISTINCT o.id)::int AS total_orders,
               COUNT(DISTINCT o.customer_id)::int AS total_customers,
               SUM(oi.quantity * oi.unit_price_at_sale) AS total_revenue
        FROM orders o JOIN order_items oi ON oi.order_id = o.id
        WHERE o.org_id = ${tenantId}`;
  }
}

function buildMcpServer(env: Env, ctx: UserContext): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-06", version: "0.6.0" });
  const connStr = env.HYPERDRIVE?.connectionString ?? env.NEON_URL;
  const sql = postgres(connStr, { max: 1, fetch_types: false });

  server.tool(
    "describe_schema",
    "Describe the sales database schema: tables, columns and how they relate. Use this when the user asks about the data structure.",
    {},
    { readOnlyHint: true },
    async () => {
      const schema = `
# Sales Database Schema (3NF) — Step 06

## customers
- id (PK), org_id, name, email, city

## categories
- id (PK), org_id, name

## products
- id (PK), org_id, name, category_id (FK→categories), unit_price

## orders
- id (PK), org_id, customer_id (FK→customers), order_date

## order_items
- id (PK), order_id (FK→orders), product_id (FK→products), quantity, unit_price_at_sale

## Production features
- Connections pooled through Cloudflare Hyperdrive (caching disabled to protect RLS)
- Row-level security (RLS) enforced on every table — a query with no company set sees no rows
- Every tool call sets app.tenant_id inside a transaction via forTenant()
- list_orders supports cursor pagination and date/customer/product filters
- create_order inserts order and items in one transaction, copying current price
      `.trim();
      return { content: [{ type: "text" as const, text: schema }], structuredContent: { schema } };
    }
  );

  server.tool(
    "answer_business_question",
    `Answer one of these named business questions using fixed SQL: ${BUSINESS_QUESTIONS.join(", ")}. Use this when the user asks about sales, revenue, customers or products.`,
    { question: z.enum(BUSINESS_QUESTIONS).describe("The business question to answer") },
    { readOnlyHint: true },
    async ({ question }) => {
      const rows = await forTenant(sql, ctx.tenantId, async (tx) => {
        await ensureSeedData(tx, ctx.tenantId);
        return runBusinessQuestion(tx, ctx.tenantId, question);
      });
      const text = JSON.stringify(rows, null, 2);
      return { content: [{ type: "text" as const, text }], structuredContent: { question, rows } };
    }
  );

  server.tool(
    "compare_designs",
    "Compare the flat (denormalized) design against the normalized 3NF design for a business question. Use this to explain why normalization matters.",
    { question: z.enum(["top_products", "best_customers", "revenue_by_category"]) },
    { readOnlyHint: true },
    async ({ question }) => {
      const normalized = await forTenant(sql, ctx.tenantId, async (tx) => {
        await ensureSeedData(tx, ctx.tenantId);
        return runBusinessQuestion(tx, ctx.tenantId, question);
      });
      const explanation = `
## Flat (denormalized) design problems:
- Customer city repeated in every order row → one update misses a row → two cities for the same customer
- Product category repeated in every order_item → rename in one place, stale data elsewhere
- Price repeated without history → can't tell what was charged at the time of sale

## Normalized (3NF) design:
- City stored once in customers → always consistent
- Category stored once in categories → rename everywhere instantly
- unit_price_at_sale in order_items → historical price preserved

## Result for "${question}":
${JSON.stringify(normalized, null, 2)}
      `.trim();
      return { content: [{ type: "text" as const, text: explanation }], structuredContent: { question, normalized } };
    }
  );

  server.tool(
    "list_orders",
    "List orders with optional filters and cursor pagination. Returns up to 50 orders per page. Use cursor from previous response to get the next page.",
    {
      limit: z.number().int().min(1).max(50).default(20).describe("Orders per page (max 50)"),
      cursor: z.number().int().optional().describe("ID of the last order from the previous page"),
      customer_name: z.string().optional().describe("Filter by customer name (partial match)"),
      product_name: z.string().optional().describe("Filter by product name in the order (partial match)"),
      date_from: z.string().optional().describe("Filter orders from this date (YYYY-MM-DD)"),
      date_to: z.string().optional().describe("Filter orders up to this date (YYYY-MM-DD)"),
    },
    { readOnlyHint: true },
    async ({ limit, cursor, customer_name, product_name, date_from, date_to }) => {
      const rows = await forTenant(sql, ctx.tenantId, async (tx) => {
        await ensureSeedData(tx, ctx.tenantId);
        return tx`
          SELECT o.id, o.order_date::text, c.name AS customer, c.city,
                 COUNT(oi.id)::int AS item_count,
                 SUM(oi.quantity * oi.unit_price_at_sale) AS total
          FROM orders o
          JOIN customers c ON c.id = o.customer_id
          LEFT JOIN order_items oi ON oi.order_id = o.id
          WHERE o.org_id = ${ctx.tenantId}
          ${cursor ? tx`AND o.id > ${cursor}` : tx``}
          ${customer_name ? tx`AND c.name ILIKE ${"%" + customer_name + "%"}` : tx``}
          ${date_from ? tx`AND o.order_date >= ${date_from}::date` : tx``}
          ${date_to ? tx`AND o.order_date <= ${date_to}::date` : tx``}
          ${product_name ? tx`AND EXISTS (
            SELECT 1 FROM order_items oi2
            JOIN products p ON p.id = oi2.product_id
            WHERE oi2.order_id = o.id AND p.name ILIKE ${"%" + product_name + "%"}
          )` : tx``}
          GROUP BY o.id, o.order_date, c.name, c.city
          ORDER BY o.id
          LIMIT ${limit + 1}
        `;
      });

      const hasMore = rows.length > limit;
      const page = hasMore ? rows.slice(0, limit) : rows;
      const nextCursor = hasMore ? page[page.length - 1].id : null;
      const result = { orders: page, next_cursor: nextCursor, has_more: hasMore };
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
  );

  server.tool(
    "get_sales_summary",
    "Get sales totals grouped by month, product, or customer. Returns a compact summary that fits the model context.",
    { group_by: z.enum(["month", "product", "customer"]).describe("How to group the summary") },
    { readOnlyHint: true },
    async ({ group_by }) => {
      const rows = await forTenant(sql, ctx.tenantId, async (tx) => {
        await ensureSeedData(tx, ctx.tenantId);
        if (group_by === "month") {
          return tx`
            SELECT TO_CHAR(o.order_date, 'YYYY-MM') AS period,
                   COUNT(DISTINCT o.id)::int AS orders,
                   SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
            FROM orders o JOIN order_items oi ON oi.order_id = o.id
            WHERE o.org_id = ${ctx.tenantId}
            GROUP BY period ORDER BY period DESC LIMIT 24`;
        }
        if (group_by === "product") {
          return tx`
            SELECT p.name AS product, SUM(oi.quantity)::int AS units_sold,
                   SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
            FROM order_items oi
            JOIN products p ON p.id = oi.product_id
            JOIN orders o ON o.id = oi.order_id
            WHERE o.org_id = ${ctx.tenantId}
            GROUP BY p.name ORDER BY revenue DESC LIMIT 20`;
        }
        return tx`
          SELECT c.name AS customer, c.city,
                 COUNT(DISTINCT o.id)::int AS orders,
                 SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
          FROM customers c
          JOIN orders o ON o.customer_id = c.id
          JOIN order_items oi ON oi.order_id = o.id
          WHERE o.org_id = ${ctx.tenantId}
          GROUP BY c.name, c.city ORDER BY revenue DESC LIMIT 20`;
      });
      const result = { group_by, rows };
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
  );

  server.tool(
    "create_order",
    "Create a new order with line items. Copies current product price into unit_price_at_sale. Inserts order and items in one transaction.",
    {
      customer_email: z.string().email().describe("Email of an existing customer"),
      order_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Must be YYYY-MM-DD").describe("Order date"),
      items: z.array(z.object({
        product_id: z.number().int().positive().describe("Product ID"),
        quantity: z.number().int().min(1).describe("Quantity (minimum 1)"),
      })).min(1).describe("Line items — at least one required"),
    },
    { readOnlyHint: false },
    async ({ customer_email, order_date, items }) => {
      const result = await forTenant(sql, ctx.tenantId, async (tx) => {
        const [customer] = await tx`
          SELECT id FROM customers
          WHERE email = ${customer_email} AND org_id = ${ctx.tenantId}`;
        if (!customer) throw new Error("Customer not found.");

        const productIds = items.map(i => i.product_id);
        const products = await tx`
          SELECT id, name, unit_price FROM products
          WHERE id = ANY(${productIds}) AND org_id = ${ctx.tenantId}`;
        if (products.length !== productIds.length) throw new Error("One or more products not found.");

        const priceMap = new Map(products.map((p: { id: number; unit_price: number }) => [p.id, Number(p.unit_price)]));

        const [order] = await tx`
          INSERT INTO orders (org_id, customer_id, order_date)
          VALUES (${ctx.tenantId}, ${customer.id}, ${order_date}::date)
          RETURNING id`;

        for (const item of items) {
          const unitPrice = priceMap.get(item.product_id)!;
          await tx`
            INSERT INTO order_items (order_id, product_id, quantity, unit_price_at_sale)
            VALUES (${order.id}, ${item.product_id}, ${item.quantity}, ${unitPrice})`;
        }

        const total = items.reduce((sum, item) => sum + item.quantity * priceMap.get(item.product_id)!, 0);
        return { order_id: order.id, customer_email, order_date, item_count: items.length, total };
      });

      const text = `Order created: ID ${result.order_id}, ${result.item_count} item(s), total ${result.total}.`;
      return { content: [{ type: "text" as const, text }], structuredContent: result };
    }
  );

  return server;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const baseUrl = `${url.protocol}//${url.host}`;

    try { await migrate(env.DB); } catch { /* already migrated */ }

    if (url.pathname === "/.well-known/oauth-authorization-server") {
      return Response.json(getAuthMetadata(baseUrl), { headers: { "Access-Control-Allow-Origin": "*" } });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version",
        },
      });
    }

    if (url.pathname === "/auth/register" && request.method === "POST") {
      let body: Record<string, unknown> = {};
      try { body = await request.json() as Record<string, unknown>; } catch { /* empty */ }
      const redirectUris = (body.redirect_uris as string[]) ?? [];
      const clientId = generateId(); const clientSecret = generateToken();
      const clientName = (body.client_name as string | undefined) ?? "MCP Client";
      await createClient(env.DB, clientId, clientSecret, redirectUris, clientName);
      return Response.json({ client_id: clientId, client_secret: clientSecret, redirect_uris: redirectUris, grant_types: ["authorization_code"], response_types: ["code"], token_endpoint_auth_method: "client_secret_post", client_name: clientName }, { headers: { "Access-Control-Allow-Origin": "*" } });
    }

    if (url.pathname === "/auth/signup" && request.method === "GET") {
      return new Response(signupPage(baseUrl, Object.fromEntries(url.searchParams)), { headers: { "Content-Type": "text/html" } });
    }

    if (url.pathname === "/auth/signup" && request.method === "POST") {
      const form = await request.formData();
      const email = form.get("email") as string;
      const password = form.get("password") as string;
      const company = form.get("company") as string;
      const existing = await getUserByEmail(env.DB, email);
      if (existing) return new Response("Email already registered.", { status: 400 });
      const tenantId = generateId();
      const userId = generateId();
      await createTenant(env.DB, tenantId, company);
      await createUser(env.DB, { id: userId, email, password_hash: await hashPassword(password), tenant_id: tenantId, role: "admin" });
      return new Response(loginPage(baseUrl, Object.fromEntries(url.searchParams)), { headers: { "Content-Type": "text/html" } });
    }

    if (url.pathname === "/auth/authorize" && request.method === "GET") {
      return new Response(loginPage(baseUrl, Object.fromEntries(url.searchParams)), { headers: { "Content-Type": "text/html" } });
    }

    if (url.pathname === "/auth/authorize" && request.method === "POST") {
      const form = await request.formData();
      const email = form.get("email") as string;
      const password = form.get("password") as string;
      const redirectUri = url.searchParams.get("redirect_uri") ?? "";
      const state = url.searchParams.get("state") ?? "";
      const clientId = url.searchParams.get("client_id") ?? "";
      const codeChallenge = url.searchParams.get("code_challenge") ?? undefined;
      if (clientId) {
        const client = await getClient(env.DB, clientId);
        if (!client || (client.redirect_uris.length > 0 && !client.redirect_uris.includes(redirectUri))) {
          return new Response("Invalid redirect_uri for this client.", { status: 400 });
        }
      }
      const user = await getUserByEmail(env.DB, email);
      if (!user || !(await verifyPassword(password, user.password_hash))) {
        return new Response("Invalid email or password.", { status: 401 });
      }
      const code = generateToken();
      await createAuthCode(env.DB, code, user.id, user.tenant_id, redirectUri, codeChallenge);
      const redirect = new URL(redirectUri);
      redirect.searchParams.set("code", code);
      if (state) redirect.searchParams.set("state", state);
      return Response.redirect(redirect.toString(), 302);
    }

    if (url.pathname === "/auth/token" && request.method === "POST") {
      const body = await request.formData().catch(() => null);
      const code = body?.get("code") as string;
      const codeVerifier = body?.get("code_verifier") as string | null;
      const redirectUri = body?.get("redirect_uri") as string | null;
      if (!code) return Response.json({ error: "invalid_request" }, { status: 400 });
      const result = await consumeAuthCode(env.DB, code);
      if (!result) return Response.json({ error: "invalid_grant" }, { status: 400 });
      if (redirectUri && result.redirectUri && redirectUri !== result.redirectUri) {
        return Response.json({ error: "invalid_grant", error_description: "redirect_uri mismatch" }, { status: 400 });
      }
      if (result.codeChallenge) {
        if (!codeVerifier) return Response.json({ error: "invalid_request", error_description: "code_verifier required" }, { status: 400 });
        const verifierBytes = new TextEncoder().encode(codeVerifier);
        const challengeBytes = await crypto.subtle.digest("SHA-256", verifierBytes);
        const computedChallenge = btoa(String.fromCharCode(...new Uint8Array(challengeBytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
        if (computedChallenge !== result.codeChallenge) return Response.json({ error: "invalid_grant", error_description: "PKCE verification failed" }, { status: 400 });
      }
      const tokenId = generateToken();
      await createToken(env.DB, { id: tokenId, user_id: result.userId, tenant_id: result.tenantId, expires_at: Date.now() + 86400000 });
      return Response.json({ access_token: tokenId, token_type: "Bearer", expires_in: 86400 });
    }

    if (url.pathname === "/mcp") {
      const userCtx = await authenticate(request, env);
      if (!userCtx) {
        return new Response(JSON.stringify({ error: "unauthorized" }), {
          status: 401,
          headers: {
            "Content-Type": "application/json",
            "WWW-Authenticate": `Bearer realm="${baseUrl}"`,
            "Link": `<${baseUrl}/.well-known/oauth-authorization-server>; rel="oauth-authorization-server"`,
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
      const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      const server = buildMcpServer(env, userCtx);
      await server.connect(transport);
      const response = await transport.handleRequest(request);
      const newHeaders = new Headers(response.headers);
      newHeaders.set("Access-Control-Allow-Origin", "*");
      return new Response(response.body, { status: response.status, headers: newHeaders });
    }

    return new Response("Not found", { status: 404 });
  },
};
