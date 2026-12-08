import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { neon } from "@neondatabase/serverless";
import {
  migrate, getUserByEmail, createUser, createTenant, createToken,
  getToken, getUserById, createAuthCode, consumeAuthCode, createClient, getClient,
} from "./db.js";
import {
  hashPassword, verifyPassword, generateId, generateToken,
  getAuthMetadata, loginPage, signupPage,
} from "./auth.js";
import { runMigrations, seedSampleData } from "./migrations.js";

interface Env {
  DB: D1Database;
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

const BUSINESS_QUESTIONS = [
  "monthly_revenue",
  "top_products",
  "best_customers",
  "revenue_by_category",
  "orders_per_customer",
  "average_order_value",
  "products_never_ordered",
  "revenue_by_city",
  "top_products_this_month",
  "total_sales_summary",
] as const;

type BusinessQuestion = typeof BUSINESS_QUESTIONS[number];

async function runBusinessQuestion(sql: ReturnType<typeof neon>, orgId: string, question: BusinessQuestion) {
  switch (question) {
    case "monthly_revenue":
      return sql`
        SELECT TO_CHAR(o.order_date, 'YYYY-MM') AS month, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM orders o JOIN order_items oi ON oi.order_id = o.id
        WHERE o.org_id = ${orgId}
        GROUP BY month ORDER BY month DESC LIMIT 12
      `;
    case "top_products":
      return sql`
        SELECT p.name, SUM(oi.quantity) AS units_sold, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM order_items oi JOIN products p ON p.id = oi.product_id
        JOIN orders o ON o.id = oi.order_id WHERE o.org_id = ${orgId}
        GROUP BY p.name ORDER BY revenue DESC LIMIT 10
      `;
    case "best_customers":
      return sql`
        SELECT c.name, c.city, SUM(oi.quantity * oi.unit_price_at_sale) AS total_spent
        FROM customers c JOIN orders o ON o.customer_id = c.id
        JOIN order_items oi ON oi.order_id = o.id WHERE o.org_id = ${orgId}
        GROUP BY c.name, c.city ORDER BY total_spent DESC LIMIT 10
      `;
    case "revenue_by_category":
      return sql`
        SELECT cat.name AS category, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM categories cat JOIN products p ON p.category_id = cat.id
        JOIN order_items oi ON oi.product_id = p.id
        JOIN orders o ON o.id = oi.order_id WHERE o.org_id = ${orgId}
        GROUP BY cat.name ORDER BY revenue DESC
      `;
    case "orders_per_customer":
      return sql`
        SELECT c.name, COUNT(DISTINCT o.id) AS order_count
        FROM customers c JOIN orders o ON o.customer_id = c.id
        WHERE o.org_id = ${orgId} GROUP BY c.name ORDER BY order_count DESC
      `;
    case "average_order_value":
      return sql`
        SELECT ROUND(AVG(order_total), 2) AS avg_order_value
        FROM (
          SELECT o.id, SUM(oi.quantity * oi.unit_price_at_sale) AS order_total
          FROM orders o JOIN order_items oi ON oi.order_id = o.id
          WHERE o.org_id = ${orgId} GROUP BY o.id
        ) t
      `;
    case "products_never_ordered":
      return sql`
        SELECT p.name FROM products p
        WHERE p.org_id = ${orgId}
        AND p.id NOT IN (SELECT DISTINCT oi.product_id FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE o.org_id = ${orgId})
      `;
    case "revenue_by_city":
      return sql`
        SELECT c.city, SUM(oi.quantity * oi.unit_price_at_sale) AS revenue
        FROM customers c JOIN orders o ON o.customer_id = c.id
        JOIN order_items oi ON oi.order_id = o.id WHERE o.org_id = ${orgId}
        GROUP BY c.city ORDER BY revenue DESC
      `;
    case "top_products_this_month":
      return sql`
        SELECT p.name, SUM(oi.quantity) AS units_sold
        FROM order_items oi JOIN products p ON p.id = oi.product_id
        JOIN orders o ON o.id = oi.order_id
        WHERE o.org_id = ${orgId} AND DATE_TRUNC('month', o.order_date) = DATE_TRUNC('month', CURRENT_DATE)
        GROUP BY p.name ORDER BY units_sold DESC LIMIT 5
      `;
    case "total_sales_summary":
      return sql`
        SELECT COUNT(DISTINCT o.id) AS total_orders,
               COUNT(DISTINCT o.customer_id) AS total_customers,
               SUM(oi.quantity * oi.unit_price_at_sale) AS total_revenue
        FROM orders o JOIN order_items oi ON oi.order_id = o.id
        WHERE o.org_id = ${orgId}
      `;
  }
}

function buildMcpServer(env: Env, ctx: UserContext): McpServer {
  const server = new McpServer({ name: "learn-mcp-step-05", version: "0.5.0" });
  const sql = neon(env.NEON_URL);

  server.tool(
    "describe_schema",
    "Describe the sales database schema: tables, columns and how they relate. Use this when the user asks about the data structure.",
    {},
    { readOnlyHint: true },
    async () => {
      const schema = `
# Sales Database Schema (3NF)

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

## Why 3NF?
- Each customer's city is stored once (in customers), not repeated in every order.
- Each product's category is stored once (in categories), not repeated in every order_item.
- unit_price_at_sale is kept in order_items on purpose: it records the price at the time of sale, which may differ from the current unit_price.
      `.trim();
      return { content: [{ type: "text" as const, text: schema }], structuredContent: { schema: "3NF sales schema" } };
    }
  );

  server.tool(
    "answer_business_question",
    `Answer one of these named business questions using fixed SQL: ${BUSINESS_QUESTIONS.join(", ")}. Use this when the user asks about sales, revenue, customers or products.`,
    {
      question: z.enum(BUSINESS_QUESTIONS).describe("The business question to answer"),
    },
    { readOnlyHint: true },
    async ({ question }) => {
      await runMigrations(env.NEON_URL);
      await seedSampleData(env.NEON_URL, ctx.tenantId);
      const rows = await runBusinessQuestion(sql, ctx.tenantId, question);
      const text = JSON.stringify(rows, null, 2);
      return { content: [{ type: "text" as const, text }], structuredContent: { question, rows } };
    }
  );

  server.tool(
    "compare_designs",
    "Compare the flat (denormalized) design against the normalized 3NF design for a business question. Use this to explain why normalization matters.",
    {
      question: z.enum(["top_products", "best_customers", "revenue_by_category"]).describe("The question to compare"),
    },
    { readOnlyHint: true },
    async ({ question }) => {
      await runMigrations(env.NEON_URL);
      await seedSampleData(env.NEON_URL, ctx.tenantId);
      const normalized = await runBusinessQuestion(sql, ctx.tenantId, question);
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
