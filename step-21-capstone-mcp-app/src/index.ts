// Stockroom Inventory — Capstone MCP App (Step 21)
// AI-native inventory and purchasing for small distributors and retailers.
// Core: tools, auth, RLS, widgets, security, pricing.
// Extra 1: Durable Objects (draft purchase orders per user).
// Extra 2: Queues (bulk supplier price-list import, non-blocking).

import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";
import postgres from "postgres";
import {
  migrate, getUserByEmail, createUser, createTenant, createToken,
  getToken, getUserById, getTenantById, getTenantMembers,
  removeMember, createAuthCode, consumeAuthCode, createClient, getClient,
} from "./db.js";
import {
  hashPassword, verifyPassword, generateId, generateToken,
  getAuthMetadata, loginPage, signupPage,
} from "./auth.js";
import { TenantContext, userObjectName } from "./tenant.js";
export { UserState } from "./user-state.js";
export { CompanyUsage } from "./company-usage.js";
import { inventoryDashboardHtml, stockTableHtml, poCardHtml } from "./widgets.js";
import { landingPage } from "./landing.js";
import { importPage } from "./import-page.js";
import { mapColumns, applyMapping, STANDARD_FIELDS, FIELD_LABELS } from "./column-mapper.js";

// ── Types ─────────────────────────────────────────────────────────────────────

interface Env {
  DB: D1Database;
  HYPERDRIVE: { connectionString: string };
  NEON_URL: string;
  AI: Ai;
  USER_STATE: DurableObjectNamespace;
  COMPANY_USAGE: DurableObjectNamespace;
  PRICE_IMPORTS: Queue;
  HMAC_SECRET: string;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
}

interface PriceImportMessage {
  importId: string;
  batchIndex: number;
  rows: string[][];
  orgId: string;
  userId: string;
  supplierId: number | null;
}

const PLANS = {
  free: { name: "Free", monthly_calls: 100, monthly_price_usd: 0 },
  pro:  { name: "Pro",  monthly_calls: 1000, monthly_price_usd: 29 },
  team: { name: "Team", monthly_calls: 10000, monthly_price_usd: 99 },
} as const;
type PlanName = keyof typeof PLANS;

function injectData(html: string, data: unknown): string {
  return html.replace("</body>", `<script>window.__MCP_DATA__=${JSON.stringify(data)};</script></body>`);
}

// ── Security helpers ──────────────────────────────────────────────────────────

function auditLog(ctx: TenantContext, tool: string, result: "ok" | "denied" | "error", detail?: string) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), event: "tool_call", org: ctx.orgId, user: ctx.userId, role: ctx.role, tool, result, ...(detail ? { detail } : {}) }));
}

async function signState(secret: string, payload: Record<string, unknown>): Promise<string> {
  const data = JSON.stringify({ ...payload, exp: Date.now() + 300_000 });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const sigHex = [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
  return btoa(JSON.stringify({ data, sig: sigHex }));
}

async function verifyState(secret: string, token: string, expected: Record<string, unknown>): Promise<void> {
  let parsed: { data: string; sig: string };
  try { parsed = JSON.parse(atob(token)); } catch { throw new Error("Invalid confirmation token."); }
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sigBytes = new Uint8Array((parsed.sig.match(/../g) ?? []).map((h: string) => parseInt(h, 16)));
  const valid = await crypto.subtle.verify("HMAC", key, sigBytes, new TextEncoder().encode(parsed.data));
  if (!valid) throw new Error("Confirmation token is invalid or was tampered with.");
  const payload = JSON.parse(parsed.data) as Record<string, unknown>;
  if (typeof payload.exp === "number" && payload.exp < Date.now()) throw new Error("Confirmation expired — please start the action again.");
  for (const [k, v] of Object.entries(expected)) {
    if (payload[k] !== v) throw new Error("Confirmation does not match this request.");
  }
}

// ── DO helpers ────────────────────────────────────────────────────────────────

function getUserState(env: Env, ctx: TenantContext): DurableObjectStub {
  return env.USER_STATE.get(env.USER_STATE.idFromName(userObjectName(ctx)));
}

async function callUserState(stub: DurableObjectStub, body: object): Promise<any> {
  const res = await stub.fetch("https://user-state/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return res.json();
}

async function checkRateLimit(stub: DurableObjectStub): Promise<void> {
  const result = await callUserState(stub, { action: "checkRateLimit" });
  if (!result.ok) throw new Error(result.message);
}

function getCompanyUsage(env: Env, orgId: string): DurableObjectStub {
  return env.COMPANY_USAGE.get(env.COMPANY_USAGE.idFromName(`org:${orgId}`));
}

async function callCompanyUsage(stub: DurableObjectStub, action: string): Promise<any> {
  const res = await stub.fetch("https://company-usage/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
  return res.json();
}

// ── Neon helpers ──────────────────────────────────────────────────────────────

async function forTenant<T>(sql: postgres.Sql, tenantId: string, fn: (tx: postgres.TransactionSql) => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

async function getCompanyPlan(sql: postgres.Sql, orgId: string): Promise<PlanName> {
  const rows = await sql.begin(async (tx) => {
    await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
    return tx`SELECT plan_name FROM company_plans WHERE org_id = ${orgId}`;
  });
  return (rows[0]?.plan_name as PlanName) ?? "free";
}

async function ensureSeedData(tx: postgres.TransactionSql, orgId: string) {
  const [row] = await tx`SELECT COUNT(*)::int AS count FROM inv_products WHERE org_id = ${orgId}`;
  if (row.count > 0) return;
  try {
    const [sup1] = await tx`INSERT INTO inv_suppliers (org_id, name, email, terms) VALUES (${orgId}, 'Al-Fatah Electronics', 'orders@alfatah.pk', 'Net 30') RETURNING id`;
    const [sup2] = await tx`INSERT INTO inv_suppliers (org_id, name, email, terms) VALUES (${orgId}, 'Metro Office Supplies', 'sales@metro.pk', 'Net 15') RETURNING id`;
    await tx`INSERT INTO inv_products (org_id, name, sku, unit, unit_cost, reorder_level, supplier_id) VALUES
      (${orgId}, 'Printer Paper A4', 'PPR-A4-500', 'ream', 850, 20, ${sup2.id}),
      (${orgId}, 'USB Flash Drive 32GB', 'USB-32G', 'unit', 1200, 10, ${sup1.id}),
      (${orgId}, 'HDMI Cable 1.5m', 'HDMI-1.5', 'unit', 350, 15, ${sup1.id}),
      (${orgId}, 'Ballpoint Pen Box', 'PEN-BOX', 'box', 250, 5, ${sup2.id}),
      (${orgId}, 'Stapler Heavy Duty', 'STP-HD', 'unit', 1500, 3, ${sup2.id})`;
    const products = await tx`SELECT id FROM inv_products WHERE org_id = ${orgId} ORDER BY id`;
    const qtys = [45, 23, 8, 12, 2];
    for (let i = 0; i < products.length; i++) {
      await tx`INSERT INTO inv_stock_movements (org_id, product_id, quantity, movement_type, reference) VALUES (${orgId}, ${products[i].id}, ${qtys[i]}, 'receive', 'opening-stock')`;
    }
  } catch (e: any) {
    // Concurrent first-request race — the other transaction won, seed data is there
    if (!e?.message?.includes('duplicate key') && !e?.message?.includes('unique constraint')) throw e;
  }
}

// ── Auth ──────────────────────────────────────────────────────────────────────

async function resolveTenant(request: Request, env: Env): Promise<TenantContext | null> {
  const auth = request.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const tokenId = auth.slice(7);
  const token = await getToken(env.DB, tokenId);
  if (!token || token.expires_at < Date.now()) return null;
  const user = await getUserById(env.DB, token.user_id);
  if (!user || user.tenant_id !== token.tenant_id || user.role === "removed") return null;
  const tenant = await getTenantById(env.DB, token.tenant_id);
  if (!tenant) return null;
  return { orgId: user.tenant_id, userId: user.id, role: user.role as "member" | "admin", email: user.email, tier: (tenant.tier ?? "shared") as "shared" | "enterprise" };
}

// ── MCP server ────────────────────────────────────────────────────────────────

function buildMcpServer(env: Env, ctx: TenantContext): McpServer {
  const server = new McpServer({ name: "stockroom-inventory", version: "1.0.0" });
  const userState = getUserState(env, ctx);
  const connStr = env.HYPERDRIVE?.connectionString ?? env.NEON_URL;
  const sql = postgres(connStr, { max: 1, fetch_types: false });

  // ── MCP Apps: register ui:// resources so clients can render widgets ───────
  server.registerResource("inventory-dashboard", "ui://inventory-dashboard", { mimeType: "text/html", description: "Inventory KPI dashboard: SKUs, low-stock count, total value and open POs" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "text/html", text: inventoryDashboardHtml as string }],
  }));
  server.registerResource("stock-table", "ui://stock-table", { mimeType: "text/html", description: "Stock levels table with reorder status" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "text/html", text: stockTableHtml as string }],
  }));
  server.registerResource("po-card", "ui://po-card", { mimeType: "text/html", description: "Purchase order detail card with line items" }, async (uri) => ({
    contents: [{ uri: uri.href, mimeType: "text/html", text: poCardHtml as string }],
  }));

  // ── Dashboard (Core: screens in chat) ─────────────────────────────────────

  server.registerTool("get_inventory_dashboard", {
      description: "Show a visual KPI dashboard: total SKUs, low-stock items, total stock value and open purchase orders. Use this when the user asks 'how is our stock?', 'show inventory overview', 'dashboard' or 'what do we have?'.",
      inputSchema: z.object({}),
    }, async () => {
      const data = await forTenant(sql, ctx.orgId, async (tx) => {
        await ensureSeedData(tx, ctx.orgId);
        const [summary] = await tx`SELECT COUNT(*)::int AS total_skus, SUM(CASE WHEN current_stock <= reorder_level THEN 1 ELSE 0 END)::int AS low_stock_count, COALESCE(SUM(stock_value), 0)::numeric AS total_value FROM inv_stock_levels WHERE org_id = ${ctx.orgId}`;
        const [pos] = await tx`SELECT COUNT(*)::int AS open_pos FROM inv_purchase_orders WHERE org_id = ${ctx.orgId} AND status NOT IN ('received','cancelled')`;
        return { total_skus: Number(summary.total_skus), low_stock_count: Number(summary.low_stock_count), total_value: Number(summary.total_value), open_pos: Number(pos.open_pos), currency: "PKR" };
      });
      return {
        content: [
          { type: "text" as const, text: `Inventory: ${data.total_skus} SKUs, ${data.low_stock_count} low-stock, PKR ${data.total_value.toLocaleString()} total value, ${data.open_pos} open POs.` },
          { type: "resource" as const, resource: { uri: "ui://inventory-dashboard", mimeType: "text/html", text: injectData(inventoryDashboardHtml as string, data) } },
        ],
        _meta: { ui: { resourceUri: "ui://inventory-dashboard" } },
        structuredContent: data,
      };
    }
  );

  // ── Stock levels (Core: screens in chat) ───────────────────────────────────

  server.registerTool("get_stock_levels", {
      description: "Show a table of all products with current stock quantity, reorder level and status (OK or Low). Use this when the user wants to browse inventory, check what is running low, or see all stock.",
      inputSchema: z.object({ show_low_only: z.boolean().default(false).describe("Show only products at or below reorder level") }),
    }, async ({ show_low_only }) => {
      const products = await forTenant(sql, ctx.orgId, async (tx) => {
        await ensureSeedData(tx, ctx.orgId);
        return show_low_only
          ? tx`SELECT id, name, sku, unit, unit_cost::numeric, reorder_level, current_stock::int, stock_value::numeric, supplier_name FROM inv_stock_levels WHERE org_id = ${ctx.orgId} AND current_stock <= reorder_level ORDER BY current_stock ASC`
          : tx`SELECT id, name, sku, unit, unit_cost::numeric, reorder_level, current_stock::int, stock_value::numeric, supplier_name FROM inv_stock_levels WHERE org_id = ${ctx.orgId} ORDER BY name`;
      });
      const result = { products };
      return {
        content: [
          { type: "text" as const, text: `${products.length} products${show_low_only ? " at or below reorder level" : ""}.` },
          { type: "resource" as const, resource: { uri: "ui://stock-table", mimeType: "text/html", text: injectData(stockTableHtml as string, result) } },
        ],
        _meta: { ui: { resourceUri: "ui://stock-table" } },
        structuredContent: result,
      };
    }
  );

  // ── Stock movement (Core: business data) ──────────────────────────────────

  server.registerTool("add_stock_movement", {
      description: "Record a stock quantity change: receive goods in, record consumption/use, or make a manual adjustment. Use when stock arrives, is used, or the count needs correcting.",
      inputSchema: z.object({
      product_id: z.number().int().positive().describe("Product ID from get_stock_levels"),
      quantity: z.number().int().describe("Units to add (positive) or remove (negative)"),
      movement_type: z.enum(["receive", "use", "adjustment"]),
      reference: z.string().max(200).optional().describe("PO number, invoice number or note"),
    }),
    }, async ({ product_id, quantity, movement_type, reference }) => {
      await checkRateLimit(userState);
      const result = await forTenant(sql, ctx.orgId, async (tx) => {
        const [product] = await tx`SELECT id, name FROM inv_products WHERE id = ${product_id} AND org_id = ${ctx.orgId}`;
        if (!product) throw new Error("Product not found.");
        await tx`INSERT INTO inv_stock_movements (org_id, product_id, quantity, movement_type, reference) VALUES (${ctx.orgId}, ${product_id}, ${quantity}, ${movement_type}, ${reference ?? null})`;
        const [lvl] = await tx`SELECT current_stock::int FROM inv_stock_levels WHERE id = ${product_id} AND org_id = ${ctx.orgId}`;
        return { product_name: product.name, quantity, movement_type, new_stock: Number(lvl?.current_stock ?? 0) };
      });
      auditLog(ctx, "add_stock_movement", "ok", `product_id=${product_id} qty=${quantity} type=${movement_type}`);
      return { content: [{ type: "text" as const, text: `${movement_type}: ${quantity > 0 ? "+" : ""}${quantity} ${result.product_name}. New stock: ${result.new_stock}.` }], structuredContent: result };
    }
  );

  // ── Products (Core: create & manage) ─────────────────────────────────────

  server.registerTool("create_product", {
      description: "Create a new product in inventory. Use when the user wants to add a new item, SKU or product that does not exist yet. After creation, use add_stock_movement to set the opening stock quantity.",
      inputSchema: z.object({
        name: z.string().min(1).max(200).describe("Product name"),
        sku: z.string().min(1).max(50).describe("Unique SKU or product code"),
        unit: z.string().max(50).default("unit").describe("Unit of measure e.g. unit, box, kg, ream"),
        unit_cost: z.number().min(0).default(0).describe("Cost price per unit in PKR"),
        reorder_level: z.number().int().min(0).default(5).describe("Minimum stock level before reorder alert"),
        supplier_id: z.number().int().positive().optional().describe("Supplier ID from list_suppliers"),
        opening_stock: z.number().int().min(0).default(0).describe("Opening stock quantity to record immediately"),
      }),
    }, async ({ name, sku, unit, unit_cost, reorder_level, supplier_id, opening_stock }) => {
      await checkRateLimit(userState);
      const result = await forTenant(sql, ctx.orgId, async (tx) => {
        const skuUpper = sku.trim().toUpperCase();
        const [existing] = await tx`SELECT id FROM inv_products WHERE org_id = ${ctx.orgId} AND sku = ${skuUpper}`;
        if (existing) throw new Error(`SKU ${skuUpper} already exists. Use add_stock_movement to update its quantity.`);
        if (supplier_id) {
          const [sup] = await tx`SELECT id FROM inv_suppliers WHERE id = ${supplier_id} AND org_id = ${ctx.orgId}`;
          if (!sup) throw new Error("Supplier not found.");
        }
        const [product] = await tx`INSERT INTO inv_products (org_id, name, sku, unit, unit_cost, reorder_level, supplier_id) VALUES (${ctx.orgId}, ${name.trim()}, ${skuUpper}, ${unit}, ${unit_cost}, ${reorder_level}, ${supplier_id ?? null}) RETURNING id`;
        if (opening_stock > 0) {
          await tx`INSERT INTO inv_stock_movements (org_id, product_id, quantity, movement_type, reference) VALUES (${ctx.orgId}, ${product.id}, ${opening_stock}, 'receive', 'opening-stock')`;
        }
        return { id: product.id, name: name.trim(), sku: skuUpper, unit, unit_cost, reorder_level, opening_stock };
      });
      auditLog(ctx, "create_product", "ok", `sku=${result.sku}`);
      return {
        content: [{ type: "text" as const, text: `Product created: ${result.name} (${result.sku}) — ${result.opening_stock} ${result.unit}s in stock at PKR ${result.unit_cost.toLocaleString()} each. Total value: PKR ${(result.opening_stock * result.unit_cost).toLocaleString()}.` }],
        structuredContent: result,
      };
    }
  );

  server.registerTool("update_product", {
      description: "Update an existing product's details such as name, unit cost, reorder level or supplier. Use when price changes or product details need correction.",
      inputSchema: z.object({
        product_id: z.number().int().positive().describe("Product ID from get_stock_levels"),
        name: z.string().min(1).max(200).optional(),
        unit_cost: z.number().min(0).optional().describe("New cost price per unit in PKR"),
        reorder_level: z.number().int().min(0).optional(),
        unit: z.string().max(50).optional(),
        supplier_id: z.number().int().positive().optional(),
      }),
    }, async ({ product_id, name, unit_cost, reorder_level, unit, supplier_id }) => {
      await checkRateLimit(userState);
      const result = await forTenant(sql, ctx.orgId, async (tx) => {
        const [product] = await tx`SELECT id, name, sku FROM inv_products WHERE id = ${product_id} AND org_id = ${ctx.orgId}`;
        if (!product) throw new Error("Product not found.");
        await tx`UPDATE inv_products SET
          name        = COALESCE(${name ?? null}, name),
          unit_cost   = COALESCE(${unit_cost ?? null}, unit_cost),
          reorder_level = COALESCE(${reorder_level ?? null}, reorder_level),
          unit        = COALESCE(${unit ?? null}, unit),
          supplier_id = COALESCE(${supplier_id ?? null}, supplier_id)
          WHERE id = ${product_id} AND org_id = ${ctx.orgId}`;
        return { id: product_id, sku: product.sku, updated: { name, unit_cost, reorder_level, unit, supplier_id } };
      });
      auditLog(ctx, "update_product", "ok", `product_id=${product_id}`);
      return { content: [{ type: "text" as const, text: `Product ${result.sku} updated successfully.` }], structuredContent: result };
    }
  );

  // ── Suppliers (Core: business data) ───────────────────────────────────────

  server.registerTool("list_suppliers", {
      description: "List all suppliers with contact details and payment terms.",
      inputSchema: z.object({}),
    }, async () => {
      const suppliers = await forTenant(sql, ctx.orgId, async (tx) => {
        await ensureSeedData(tx, ctx.orgId);
        return tx`SELECT id, name, email, phone, terms FROM inv_suppliers WHERE org_id = ${ctx.orgId} ORDER BY name`;
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(suppliers, null, 2) }], structuredContent: { suppliers } };
    }
  );

  // ── Purchase orders (Core: business data + screens) ────────────────────────

  server.registerTool("list_purchase_orders", {
      description: "List purchase orders filtered by status. Use when the user wants to see what was ordered, what is in transit, or what has been received.",
      inputSchema: z.object({ status: z.enum(["draft","sent","received","cancelled","all"]).default("all") }),
    }, async ({ status }) => {
      const orders = await forTenant(sql, ctx.orgId, async (tx) => {
        return status === "all"
          ? tx`SELECT po.id, s.name AS supplier_name, po.status, po.created_at::text, po.expected_delivery::text FROM inv_purchase_orders po JOIN inv_suppliers s ON s.id = po.supplier_id WHERE po.org_id = ${ctx.orgId} ORDER BY po.created_at DESC LIMIT 20`
          : tx`SELECT po.id, s.name AS supplier_name, po.status, po.created_at::text, po.expected_delivery::text FROM inv_purchase_orders po JOIN inv_suppliers s ON s.id = po.supplier_id WHERE po.org_id = ${ctx.orgId} AND po.status = ${status} ORDER BY po.created_at DESC LIMIT 20`;
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(orders, null, 2) }], structuredContent: { orders } };
    }
  );

  server.registerTool("get_purchase_order", {
      description: "Show one purchase order with its line items as a visual card widget. Use when the user asks to see PO details.",
      inputSchema: z.object({ po_id: z.number().int().positive() }),
    }, async ({ po_id }) => {
      const data = await forTenant(sql, ctx.orgId, async (tx) => {
        const [po] = await tx`SELECT po.id, s.name AS supplier_name, po.status, po.created_at::text, po.expected_delivery::text, po.notes FROM inv_purchase_orders po JOIN inv_suppliers s ON s.id = po.supplier_id WHERE po.id = ${po_id} AND po.org_id = ${ctx.orgId}`;
        if (!po) throw new Error("Purchase order not found.");
        const items = await tx`SELECT p.name AS product_name, i.qty_ordered, i.unit_cost::numeric, i.qty_received FROM inv_po_items i JOIN inv_products p ON p.id = i.product_id AND p.org_id = ${ctx.orgId} WHERE i.po_id = ${po_id}`;
        return { ...po, items };
      });
      return {
        content: [
          { type: "text" as const, text: `PO #${data.id} — ${data.supplier_name} — ${data.status}` },
          { type: "resource" as const, resource: { uri: "ui://po-card", mimeType: "text/html", text: injectData(poCardHtml as string, data) } },
        ],
        _meta: { ui: { resourceUri: "ui://po-card" } },
        structuredContent: data,
      };
    }
  );

  server.registerTool("create_purchase_order", {
      description: "Create a purchase order for a supplier with one or more line items. For building a PO over multiple messages, use add_to_draft_po instead.",
      inputSchema: z.object({supplier_id: z.number().int().positive(),
      expected_delivery: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      notes: z.string().max(500).optional(),
      items: z.array(z.object({ product_id: z.number().int().positive(), qty_ordered: z.number().int().min(1), unit_cost: z.number().positive() })).min(1),}),
    }, async ({ supplier_id, expected_delivery, notes, items }) => {
      await checkRateLimit(userState);
      const result = await forTenant(sql, ctx.orgId, async (tx) => {
        const [supplier] = await tx`SELECT id FROM inv_suppliers WHERE id = ${supplier_id} AND org_id = ${ctx.orgId}`;
        if (!supplier) throw new Error("Supplier not found.");
        const [po] = await tx`INSERT INTO inv_purchase_orders (org_id, supplier_id, status, notes, expected_delivery) VALUES (${ctx.orgId}, ${supplier_id}, 'draft', ${notes ?? null}, ${expected_delivery ?? null}) RETURNING id`;
        for (const item of items) {
          const [product] = await tx`SELECT id FROM inv_products WHERE id = ${item.product_id} AND org_id = ${ctx.orgId}`;
          if (!product) throw new Error(`Product ${item.product_id} not found in your company.`);
          await tx`INSERT INTO inv_po_items (po_id, product_id, qty_ordered, unit_cost) VALUES (${po.id}, ${item.product_id}, ${item.qty_ordered}, ${item.unit_cost})`;
        }
        const total = items.reduce((s, i) => s + i.qty_ordered * i.unit_cost, 0);
        return { po_id: po.id, item_count: items.length, total };
      });
      auditLog(ctx, "create_purchase_order", "ok", `po_id=${result.po_id}`);
      return { content: [{ type: "text" as const, text: `PO #${result.po_id} created with ${result.item_count} items. Total: PKR ${result.total.toLocaleString()}.` }], structuredContent: result };
    });

  server.registerTool("update_po_status", {
      description: "Update a purchase order status. When marking received, stock is automatically updated. Cancellation requires HMAC-signed confirmation (call once to get the token, then again to confirm).",
      inputSchema: z.object({
      po_id: z.number().int().positive(),
      status: z.enum(["sent","received","cancelled"]),
      confirm_po_id: z.number().int().positive().optional(),
      request_state: z.string().optional(),
    }),
    }, async ({ po_id, status, confirm_po_id, request_state }) => {
      await checkRateLimit(userState);
      if (status === "cancelled") {
        if (!confirm_po_id || !request_state) {
          const state = await signState(env.HMAC_SECRET, { tool: "cancel_po", po_id, orgId: ctx.orgId, userId: ctx.userId });
          return {
            content: [{ type: "text" as const, text: `⚠️ This will cancel PO #${po_id}. Call update_po_status again with confirm_po_id: ${po_id} and the request_state token to confirm.` }],
            structuredContent: { input_required: true, po_id, request_state: state },
          };
        }
        if (confirm_po_id !== po_id) throw new Error("confirm_po_id must match po_id.");
        await verifyState(env.HMAC_SECRET, request_state!, { tool: "cancel_po", po_id, orgId: ctx.orgId, userId: ctx.userId });
      }

      await forTenant(sql, ctx.orgId, async (tx) => {
        const [po] = await tx`SELECT id FROM inv_purchase_orders WHERE id = ${po_id} AND org_id = ${ctx.orgId}`;
        if (!po) throw new Error("Purchase order not found.");
        await tx`UPDATE inv_purchase_orders SET status = ${status} WHERE id = ${po_id} AND org_id = ${ctx.orgId}`;
        if (status === "received") {
          const items = await tx`SELECT product_id, qty_ordered FROM inv_po_items WHERE po_id = ${po_id}`;
          for (const item of items) {
            await tx`INSERT INTO inv_stock_movements (org_id, product_id, quantity, movement_type, reference) VALUES (${ctx.orgId}, ${item.product_id}, ${item.qty_ordered}, 'receive', ${'PO-' + po_id})`;
            await tx`UPDATE inv_po_items SET qty_received = qty_ordered WHERE po_id = ${po_id} AND product_id = ${item.product_id}`;
          }
        }
      });
      auditLog(ctx, "update_po_status", "ok", `po_id=${po_id} status=${status}`);
      return { content: [{ type: "text" as const, text: `PO #${po_id} is now ${status}.${status === "received" ? " Stock updated." : ""}` }], structuredContent: { po_id, status } };
    }
  );

  // ── Extra 1: Draft PO via Durable Object ──────────────────────────────────

  server.registerTool("add_to_draft_po", {
      description: "Add an item to your draft purchase order. Set the supplier and delivery date first, then add products one at a time. Submit when done. Extra: uses a Durable Object so the draft persists across messages.",
      inputSchema: z.object({supplier_id: z.number().int().positive().optional().describe("Set supplier once"),
      expected_delivery: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      product_id: z.number().int().positive().optional(),
      qty: z.number().int().min(1).optional().default(1),}),
    }, async ({ supplier_id, expected_delivery, product_id, qty }) => {
      await checkRateLimit(userState);
      const item = product_id != null ? { product_id, quantity: qty ?? 1 } : undefined;
      const result = await callUserState(userState, { action: "addToDraft", customer_email: supplier_id ? String(supplier_id) : undefined, order_date: expected_delivery, item });
      return { content: [{ type: "text" as const, text: `Draft PO updated.\n${JSON.stringify(result.draft, null, 2)}` }], structuredContent: { draft: result.draft } };
    });

  server.registerTool("view_draft_po", {
      description: "Show the current draft purchase order.",
      inputSchema: z.object({}),
    }, async () => {
    const result = await callUserState(userState, { action: "viewDraft" });
    if (!result.draft) return { content: [{ type: "text" as const, text: "No draft PO. Use add_to_draft_po to start one." }], structuredContent: { draft: null } };
    return { content: [{ type: "text" as const, text: JSON.stringify(result.draft, null, 2) }], structuredContent: { draft: result.draft } };
  });

  server.registerTool("clear_draft_po", {
      description: "Discard the current draft purchase order without submitting.",
      inputSchema: z.object({}),
    }, async () => {
    await checkRateLimit(userState);
    await callUserState(userState, { action: "clearDraft" });
    return { content: [{ type: "text" as const, text: "Draft PO cleared." }], structuredContent: { cleared: true } };
  });

  server.registerTool("submit_draft_po", {
      description: "Submit the current draft purchase order as a real PO.",
      inputSchema: z.object({ notes: z.string().max(500).optional() }),
    }, async ({ notes }) => {
      await checkRateLimit(userState);
      const { draft } = await callUserState(userState, { action: "submitDraft" });
      if (!draft || !draft.items || draft.items.length === 0) throw new Error("Draft PO is empty. Use add_to_draft_po to add items first.");
      const supplierId = draft.customer_email ? parseInt(draft.customer_email) : null;
      if (!supplierId) throw new Error("No supplier set. Use add_to_draft_po with supplier_id.");
      const result = await forTenant(sql, ctx.orgId, async (tx) => {
        const [supplier] = await tx`SELECT id FROM inv_suppliers WHERE id = ${supplierId} AND org_id = ${ctx.orgId}`;
        if (!supplier) throw new Error("Supplier not found.");
        const [po] = await tx`INSERT INTO inv_purchase_orders (org_id, supplier_id, status, notes, expected_delivery) VALUES (${ctx.orgId}, ${supplierId}, 'draft', ${notes ?? null}, ${draft.order_date ?? null}) RETURNING id`;
        for (const item of draft.items) {
          const [product] = await tx`SELECT id FROM inv_products WHERE id = ${item.product_id} AND org_id = ${ctx.orgId}`;
          if (!product) throw new Error(`Product ${item.product_id} not found in your company.`);
          await tx`INSERT INTO inv_po_items (po_id, product_id, qty_ordered, unit_cost) VALUES (${po.id}, ${item.product_id}, ${item.quantity}, 0)`;
        }
        return { po_id: po.id, item_count: draft.items.length };
      });
      auditLog(ctx, "submit_draft_po", "ok", `po_id=${result.po_id}`);
      return { content: [{ type: "text" as const, text: `PO #${result.po_id} created from draft with ${result.item_count} items.` }], structuredContent: result };
    }
  );

  // ── Extra 2: Bulk price import via Queue ───────────────────────────────────

  server.registerTool("import_price_list", {
      description: "Import a supplier price list from CSV in the background. CSV header must be: sku,unit_cost. Returns import ID immediately — check progress with get_import_status. Extra: uses Cloudflare Queues so a large import never blocks a tool call.",
      inputSchema: z.object({
      csv: z.string().max(100_000).describe("CSV text with header: sku,unit_cost"),
      supplier_id: z.number().int().positive().optional().describe("Link updated products to this supplier"),
    }),
    }, async ({ csv, supplier_id }) => {
      await checkRateLimit(userState);
      const lines = csv.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      if (lines.length < 2) throw new Error("CSV must have a header and at least one data row.");
      if (!lines[0].toLowerCase().includes("sku") || !lines[0].toLowerCase().includes("unit_cost")) {
        throw new Error("CSV header must be: sku,unit_cost");
      }
      const dataRows = lines.slice(1);
      if (dataRows.length > 500) throw new Error("Maximum 500 rows per import.");
      const importId = generateId();
      await forTenant(sql, ctx.orgId, async (tx) => {
        await tx`INSERT INTO inv_price_imports (id, org_id, status, total_rows) VALUES (${importId}, ${ctx.orgId}, 'pending', ${dataRows.length})`;
      });
      const BATCH_SIZE = 50;
      const parsed = dataRows.map(row => row.split(",").map(c => c.trim()));
      for (let i = 0; i < parsed.length; i += BATCH_SIZE) {
        const msg: PriceImportMessage = { importId, batchIndex: Math.floor(i / BATCH_SIZE), rows: parsed.slice(i, i + BATCH_SIZE), orgId: ctx.orgId, userId: ctx.userId, supplierId: supplier_id ?? null };
        await env.PRICE_IMPORTS.send(msg);
      }
      auditLog(ctx, "import_price_list", "ok", `import_id=${importId} rows=${dataRows.length}`);
      return { content: [{ type: "text" as const, text: `Import started. ID: ${importId}. Rows: ${dataRows.length}. Use get_import_status to check progress.` }], structuredContent: { import_id: importId, total_rows: dataRows.length } };
    }
  );

  server.registerTool("get_import_status", {
      description: "Check the status of a price list import job.",
      inputSchema: z.object({ import_id: z.string() }),
    }, async ({ import_id }) => {
      const result = await forTenant(sql, ctx.orgId, async (tx) => {
        const [imp] = await tx`SELECT id, status, total_rows, done_rows, failed_rows, created_at, finished_at FROM inv_price_imports WHERE id = ${import_id} AND org_id = ${ctx.orgId}`;
        if (!imp) throw new Error("Import not found.");
        const errors = await tx`SELECT row_number, reason FROM inv_price_import_errors WHERE import_id = ${import_id} LIMIT 10`;
        return { ...imp, errors };
      });
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }], structuredContent: result };
    }
  );

  // ── Company / billing ──────────────────────────────────────────────────────

  server.registerTool("list_my_companies", {
      description: "Show which company you are signed into and your role.",
      inputSchema: z.object({}),
    }, async () => {
    const tenant = await getTenantById(env.DB, ctx.orgId);
    return { content: [{ type: "text" as const, text: JSON.stringify([{ org_id: ctx.orgId, name: tenant?.name ?? ctx.orgId, role: ctx.role }], null, 2) }], structuredContent: { org_id: ctx.orgId, name: tenant?.name, role: ctx.role } };
  });

  server.registerTool("list_members", {
      description: "List active members of this company.",
      inputSchema: z.object({}),
    }, async () => {
    const members = await getTenantMembers(env.DB, ctx.orgId);
    return { content: [{ type: "text" as const, text: JSON.stringify(members.map(m => ({ id: m.id, email: m.email, role: m.role })), null, 2) }], structuredContent: { members } };
  });

  server.registerTool("get_my_plan", {
      description: "Show this company's billing plan and monthly tool-call usage.",
      inputSchema: z.object({}),
    }, async () => {
      const plan_name = await getCompanyPlan(sql, ctx.orgId);
      const plan = PLANS[plan_name];
      const stub = getCompanyUsage(env, ctx.orgId);
      const usage = await callCompanyUsage(stub, "get");
      const result = { plan: plan.name, used_this_month: usage.count, monthly_limit: plan.monthly_calls, remaining: Math.max(0, plan.monthly_calls - usage.count), price_usd: plan.monthly_price_usd };
      return { content: [{ type: "text" as const, text: `Plan: ${plan.name} | ${usage.count}/${plan.monthly_calls} calls used this month | $${plan.monthly_price_usd}/month` }], structuredContent: result };
    }
  );

  // ── import_products MCP tool ─────────────────────────────────────────────
  server.registerTool("import_products", {
      description: "Bulk import products from CSV text. The user pastes their product data as CSV. Automatically detects column names — works with any column headers. Required: a column for product name and a column for SKU/code. Returns how many were added or updated.",
      inputSchema: z.object({
        csv_text: z.string().min(10).describe("Raw CSV text with headers in the first row. Any column names work — name, sku, price, supplier, etc."),
      }),
    }, async ({ csv_text }) => {
      const lines = csv_text.trim().replace(/^﻿/, "").split(/\r?\n/).filter((l: string) => l.trim());
      if (lines.length < 2) return { content: [{ type: "text" as const, text: "CSV must have at least a header row and one data row." }] };

      const headers = lines[0].split(/,|;|\t/).map((h: string) => h.trim().replace(/^"|"$/g, ""));
      const rows: Record<string, string>[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = lines[i].split(/,|;|\t/).map((v: string) => v.trim().replace(/^"|"$/g, ""));
        const row: Record<string, string> = {};
        headers.forEach((h: string, idx: number) => { row[h] = vals[idx] ?? ""; });
        rows.push(row);
      }

      const mapping = mapColumns(headers);
      if (!mapping.name && !mapping.sku) {
        return { content: [{ type: "text" as const, text: `Could not detect product name or SKU columns. Your headers: ${headers.join(", ")}. Please rename them to include words like "name", "product", "sku", "code".` }] };
      }

      const { neon: neonDirect } = await import("@neondatabase/serverless" as any);
      const neonUrl = env.NEON_URL.replace(/^﻿/, "").trim();
      const db = neonDirect(neonUrl);

      try { await db`ALTER TABLE inv_products ADD COLUMN IF NOT EXISTS image_url TEXT`; } catch { /* already exists */ }

      let inserted = 0, updated = 0;
      const errors: string[] = [];

      for (const row of rows) {
        try {
          const p = applyMapping(row, mapping);
          const name = String(p.name ?? "").trim();
          const sku  = String(p.sku  ?? "").trim().toUpperCase();
          if (!name || !sku) continue;

          let supplier_id: number | null = null;
          if (p.supplier_name) {
            const [es] = await db`SELECT id FROM inv_suppliers WHERE org_id = ${ctx.orgId} AND name = ${p.supplier_name} LIMIT 1`;
            if (es) { supplier_id = es.id; }
            else { const [ns] = await db`INSERT INTO inv_suppliers (org_id, name, email, terms) VALUES (${ctx.orgId}, ${p.supplier_name}, '', 'Net 30') RETURNING id`; supplier_id = ns.id; }
          }

          const [existing] = await db`SELECT id FROM inv_products WHERE org_id = ${ctx.orgId} AND sku = ${sku}`;
          if (existing) {
            await db`UPDATE inv_products SET name=${name}, unit=${p.unit}, unit_cost=${p.unit_cost}, reorder_level=${p.reorder_level}${supplier_id ? db`, supplier_id=${supplier_id}` : db``} WHERE sku=${sku} AND org_id=${ctx.orgId}`;
            updated++;
          } else {
            await db`INSERT INTO inv_products (org_id, name, sku, unit, unit_cost, reorder_level, supplier_id) VALUES (${ctx.orgId}, ${name}, ${sku}, ${p.unit}, ${p.unit_cost}, ${p.reorder_level}, ${supplier_id})`;
            inserted++;
          }
        } catch (e: any) { errors.push(e.message); }
      }

      const detectedCols = Object.entries(mapping).filter(([,v]) => v).map(([k,v]) => `${k} ← "${v}"`).join(", ");
      const summary = `Imported ${rows.length} rows: ${inserted} new products added, ${updated} updated.${errors.length ? ` ${errors.length} errors.` : ""}\nColumn mapping detected: ${detectedCols}`;
      return { content: [{ type: "text" as const, text: summary }], structuredContent: { inserted, updated, errors } };
    }
  );

  return server;
}

// ── Worker fetch handler ───────────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const baseUrl = `${url.protocol}//${url.host}`;
    try { await migrate(env.DB); } catch { /* already migrated */ }

    if (url.pathname === "/.well-known/oauth-authorization-server") return Response.json(getAuthMetadata(baseUrl), { headers: { "Access-Control-Allow-Origin": "*" } });
    if (request.method === "OPTIONS") return new Response(null, { headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version" } });

    if (url.pathname === "/auth/register" && request.method === "POST") {
      let body: Record<string, unknown> = {};
      try { body = await request.json() as Record<string, unknown>; } catch { /* empty */ }
      const redirectUris = (body.redirect_uris as string[]) ?? [];
      const clientId = generateId(); const clientSecret = generateToken();
      const clientName = (body.client_name as string | undefined) ?? "MCP Client";
      await createClient(env.DB, clientId, clientSecret, redirectUris, clientName);
      return Response.json({ client_id: clientId, client_secret: clientSecret, redirect_uris: redirectUris, grant_types: ["authorization_code"], response_types: ["code"], token_endpoint_auth_method: "client_secret_post", client_name: clientName }, { headers: { "Access-Control-Allow-Origin": "*" } });
    }

    if (url.pathname === "/auth/signup" && request.method === "GET") return new Response(signupPage(baseUrl, Object.fromEntries(url.searchParams)), { headers: { "Content-Type": "text/html" } });
    if (url.pathname === "/auth/signup" && request.method === "POST") {
      const form = await request.formData();
      const email = form.get("email") as string;
      const password = form.get("password") as string;
      const company = form.get("company") as string;
      if (await getUserByEmail(env.DB, email)) return new Response("Email already registered.", { status: 400 });
      const tenantId = generateId(); const userId = generateId();
      await createTenant(env.DB, tenantId, company);
      await createUser(env.DB, { id: userId, email, password_hash: await hashPassword(password), tenant_id: tenantId, role: "admin" });
      return new Response(loginPage(baseUrl, Object.fromEntries(url.searchParams)), { headers: { "Content-Type": "text/html" } });
    }

    if (url.pathname === "/auth/reset-password" && request.method === "GET") {
      return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Reset Password</title>
<style>body{font-family:sans-serif;max-width:400px;margin:80px auto;padding:20px}input{width:100%;padding:8px;margin:8px 0;box-sizing:border-box}button{width:100%;padding:10px;background:#0070f3;color:white;border:none;cursor:pointer;border-radius:4px}h2{color:#333}.err{color:red}.ok{color:green}</style>
</head><body>
<h2>Reset Password</h2>
<form method="POST" action="/auth/reset-password">
  <input type="email" name="email" placeholder="Your email" required />
  <input type="password" name="new_password" placeholder="New password (min 8 chars)" minlength="8" required />
  <input type="password" name="confirm_password" placeholder="Confirm new password" minlength="8" required />
  <button type="submit">Reset Password</button>
</form>
<p style="margin-top:16px;font-size:14px;color:#6b7280"><a href="/auth/authorize">&#x2190; Back to sign in</a></p>
</body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    if (url.pathname === "/auth/reset-password" && request.method === "POST") {
      const form = await request.formData();
      const email = (form.get("email") as string ?? "").trim().toLowerCase();
      const newPassword = form.get("new_password") as string;
      const confirmPassword = form.get("confirm_password") as string;
      const fail = (msg: string) => new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Reset Password</title><style>body{font-family:sans-serif;max-width:400px;margin:80px auto;padding:20px}a{color:#0070f3}.err{color:red}</style></head><body><p class="err">${msg}</p><a href="/auth/reset-password">&#x2190; Try again</a></body></html>`, { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } });
      if (newPassword !== confirmPassword) return fail("Passwords do not match.");
      if (newPassword.length < 8) return fail("Password must be at least 8 characters.");
      const user = await getUserByEmail(env.DB, email);
      if (!user) return fail("No account found with that email.");
      const newHash = await hashPassword(newPassword);
      await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(newHash, user.id).run();
      return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Password Reset</title><style>body{font-family:sans-serif;max-width:400px;margin:80px auto;padding:20px;text-align:center}a{color:#0070f3}</style></head><body><h2>&#x2705; Password reset</h2><p>Your password has been updated. <a href="/auth/authorize">Sign in</a></p></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    }

    if (url.pathname === "/auth/authorize" && request.method === "GET") return new Response(loginPage(baseUrl, Object.fromEntries(url.searchParams)), { headers: { "Content-Type": "text/html" } });
    if (url.pathname === "/auth/authorize" && request.method === "POST") {
      const form = await request.formData();
      const email = form.get("email") as string;
      const password = form.get("password") as string;
      const redirectUri = url.searchParams.get("redirect_uri") ?? "";
      const state = url.searchParams.get("state") ?? "";
      const clientId = url.searchParams.get("client_id") ?? "";
      const codeChallenge = url.searchParams.get("code_challenge") ?? undefined;
      // Ensure client record exists — auto-register on first use so the record persists in D1
      if (clientId) {
        const client = await getClient(env.DB, clientId);
        if (!client) {
          // Auto-register: store the client with the redirect_uri it presented
          await createClient(env.DB, clientId, generateToken(), redirectUri ? [redirectUri] : [], "MCP Client");
        } else if (client.redirect_uris.length > 0 && redirectUri) {
          try {
            const reqOrigin = new URL(redirectUri).origin;
            const allowed = client.redirect_uris.some(uri => { try { return new URL(uri).origin === reqOrigin; } catch { return false; } });
            if (!allowed) return new Response("Invalid redirect_uri for this client.", { status: 400 });
          } catch { return new Response("Malformed redirect_uri.", { status: 400 }); }
        }
      }
      const user = await getUserByEmail(env.DB, email);
      if (!user || user.role === "removed" || !(await verifyPassword(password, user.password_hash))) return new Response("Invalid email or password.", { status: 401 });
      if (!redirectUri) {
        return new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Signed In</title>
<style>
  body{font-family:sans-serif;max-width:560px;margin:60px auto;padding:24px;color:#111}
  h2{text-align:center;margin-bottom:4px}
  .sub{text-align:center;color:#6b7280;margin-bottom:32px}
  .card{border:1px solid #e5e7eb;border-radius:12px;padding:20px;margin-bottom:16px}
  .card-title{font-weight:700;font-size:16px;margin-bottom:4px;display:flex;align-items:center;gap:8px}
  .card p{color:#6b7280;font-size:14px;margin:4px 0 10px}
  code{display:block;background:#f3f4f6;padding:8px 12px;border-radius:6px;font-size:13px;word-break:break-all}
  ol{color:#6b7280;font-size:14px;padding-left:20px;margin:8px 0 0}
  ol li{margin-bottom:4px}
  .back{text-align:center;margin-top:24px;font-size:14px}
  a{color:#2563eb}
</style>
</head><body>
<h2>&#x2705; Signed in successfully</h2>
<p class="sub">Welcome, <strong>${user.email}</strong>. Connect your AI client below.</p>

<div class="card">
  <div class="card-title">&#x1F916; Claude Desktop</div>
  <p>Go to <strong>Settings &#x2192; Integrations &#x2192; Add integration</strong> and enter:</p>
  <code>${baseUrl}/mcp</code>
  <ol>
    <li>Claude will redirect you to sign in</li>
    <li>Enter your email and password</li>
    <li>Start chatting &#x2014; say &#x201C;Show inventory dashboard&#x201D;</li>
  </ol>
</div>

<div class="card">
  <div class="card-title">&#x1F4AC; ChatGPT</div>
  <p>Go to <strong>Settings &#x2192; Connected apps &#x2192; Add custom app</strong> and enter:</p>
  <code>${baseUrl}/mcp</code>
  <ol>
    <li>ChatGPT will open the sign-in page</li>
    <li>Enter your email and password</li>
    <li>Start chatting &#x2014; say &#x201C;Show inventory dashboard&#x201D;</li>
  </ol>
</div>

<div class="back"><a href="/">&#x2190; Back to home</a></div>
</body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      const code = generateToken();
      await createAuthCode(env.DB, code, user.id, user.tenant_id, redirectUri, codeChallenge);
      const redirect = new URL(redirectUri);
      redirect.searchParams.set("code", code); if (state) redirect.searchParams.set("state", state);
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
      // Validate redirect_uri matches what was used in authorization
      if (redirectUri && result.redirectUri && redirectUri !== result.redirectUri) {
        return Response.json({ error: "invalid_grant", error_description: "redirect_uri mismatch" }, { status: 400 });
      }
      // Validate PKCE if code_challenge was set
      if (result.codeChallenge) {
        if (!codeVerifier) return Response.json({ error: "invalid_request", error_description: "code_verifier required" }, { status: 400 });
        const verifierBytes = new TextEncoder().encode(codeVerifier);
        const challengeBytes = await crypto.subtle.digest("SHA-256", verifierBytes);
        const computedChallenge = btoa(String.fromCharCode(...new Uint8Array(challengeBytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
        if (computedChallenge !== result.codeChallenge) return Response.json({ error: "invalid_grant", error_description: "PKCE verification failed" }, { status: 400 });
      }
      const tokenId = generateToken();
      const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
      await createToken(env.DB, { id: tokenId, user_id: result.userId, tenant_id: result.tenantId, expires_at: Date.now() + THIRTY_DAYS });
      return Response.json({ access_token: tokenId, token_type: "Bearer", expires_in: 30 * 24 * 60 * 60 });
    }

    if (url.pathname === "/ui/inventory-dashboard") {
      const data = url.searchParams.get("data");
      const html = data ? injectData(inventoryDashboardHtml as string, JSON.parse(decodeURIComponent(data))) : inventoryDashboardHtml as string;
      return new Response(html, { headers: { "Content-Type": "text/html", "Access-Control-Allow-Origin": "*" } });
    }
    if (url.pathname === "/ui/stock-table") {
      const data = url.searchParams.get("data");
      const html = data ? injectData(stockTableHtml as string, JSON.parse(decodeURIComponent(data))) : stockTableHtml as string;
      return new Response(html, { headers: { "Content-Type": "text/html", "Access-Control-Allow-Origin": "*" } });
    }
    if (url.pathname === "/ui/po-card") {
      const data = url.searchParams.get("data");
      const html = data ? injectData(poCardHtml as string, JSON.parse(decodeURIComponent(data))) : poCardHtml as string;
      return new Response(html, { headers: { "Content-Type": "text/html", "Access-Control-Allow-Origin": "*" } });
    }

    if (url.pathname === "/mcp") {
      const tenantCtx = await resolveTenant(request, env);
      if (!tenantCtx) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "Content-Type": "application/json", "WWW-Authenticate": `Bearer realm="${baseUrl}"`, "Link": `<${baseUrl}/.well-known/oauth-authorization-server>; rel="oauth-authorization-server"`, "Access-Control-Allow-Origin": "*" } });
      return createMcpHandler(() => buildMcpServer(env, tenantCtx))(request, env, ctx);
    }

    if (url.pathname === "/" && request.method === "GET") {
      return new Response(landingPage(baseUrl), { headers: { "Content-Type": "text/html" } });
    }

    if (url.pathname === "/import" && request.method === "GET") {
      return new Response(importPage(baseUrl), { headers: { "Content-Type": "text/html" } });
    }

    // ── Detect columns from uploaded file ────────────────────────────────────
    if (url.pathname === "/api/products/detect-columns" && request.method === "POST") {
      try {
        const form = await request.formData();
        const file = form.get("file") as File | null;
        if (!file) return Response.json({ error: "No file uploaded" }, { status: 400 });

        const { neon: neonDirect } = await import("@neondatabase/serverless" as any);
        const XLSX = await import("xlsx" as any);

        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        const buffer = await file.arrayBuffer();
        let rows: Record<string, string>[] = [];

        if (ext === "csv") {
          const text = new TextDecoder().decode(buffer).replace(/^﻿/, "");
          const lines = text.split(/\r?\n/).filter(l => l.trim());
          if (lines.length < 2) return Response.json({ error: "CSV must have at least 2 rows (header + data)" }, { status: 400 });
          const headers = lines[0].split(/,|;|\t/).map(h => h.trim().replace(/^"|"$/g, ""));
          for (let i = 1; i < Math.min(lines.length, 50); i++) {
            const vals = lines[i].split(/,|;|\t/).map(v => v.trim().replace(/^"|"$/g, ""));
            const row: Record<string, string> = {};
            headers.forEach((h, idx) => { row[h] = vals[idx] ?? ""; });
            rows.push(row);
          }
        } else if (ext === "xlsx" || ext === "xls") {
          const wb = XLSX.read(new Uint8Array(buffer), { type: "array" });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rows = XLSX.utils.sheet_to_json(ws, { defval: "" }).slice(0, 50);
        } else if (ext === "docx") {
          const mammoth = await import("mammoth" as any);
          const result = await mammoth.extractRawText({ buffer: Buffer.from(buffer) });
          const lines = result.value.split("\n").filter((l: string) => l.trim());
          const headerIdx = lines.findIndex((l: string) => /name|sku|price|cost|unit|item|code/i.test(l));
          if (headerIdx === -1) return Response.json({ error: "No table header found in Word document" }, { status: 400 });
          const headers = lines[headerIdx].split(/\t|\s{2,}/).map((h: string) => h.trim()).filter(Boolean);
          for (let i = headerIdx + 1; i < Math.min(lines.length, 50); i++) {
            const vals = lines[i].split(/\t|\s{2,}/).map((v: string) => v.trim());
            const row: Record<string, string> = {};
            headers.forEach((h: string, idx: number) => { row[h] = vals[idx] ?? ""; });
            rows.push(row);
          }
        } else {
          return Response.json({ error: "Unsupported file format. Use CSV, Excel, or Word." }, { status: 400 });
        }

        if (rows.length === 0) return Response.json({ error: "No data rows found in file" }, { status: 400 });
        const headers = Object.keys(rows[0]);
        const mapping = mapColumns(headers);

        return Response.json({
          headers,
          mapping,
          preview: rows.slice(0, 3),
          rows,  // all rows sent back for client-side import
          total:  rows.length,
        }, { headers: { "Access-Control-Allow-Origin": "*" } });
      } catch (e: any) {
        return Response.json({ error: e.message ?? "Failed to parse file" }, { status: 500 });
      }
    }

    // ── Bulk product import API ───────────────────────────────────────────────
    if (url.pathname === "/api/products/import" && request.method === "POST") {
      try {
        const tenantCtx = await resolveTenant(request, env);
        if (!tenantCtx) return Response.json({ error: "unauthorized" }, { status: 401 });
        const connStr = env.HYPERDRIVE?.connectionString ?? env.NEON_URL;
        const sql = postgres(connStr, { max: 1, fetch_types: false });
        let products: any[] = [];
        try { products = await request.json() as any[]; } catch { return Response.json({ error: "invalid JSON" }, { status: 400 }); }
        if (!Array.isArray(products) || products.length === 0) return Response.json({ error: "products array required" }, { status: 400 });

        // Use neon() directly — avoids Hyperdrive PgBouncer pooling issues with bulk DML
        const { neon: neonDirect } = await import("@neondatabase/serverless" as any);
        const neonUrl = env.NEON_URL.replace(/^﻿/, "").trim(); // strip BOM if present
        const db = neonDirect(neonUrl);

        // Add image_url column if not exists
        try { await db`ALTER TABLE inv_products ADD COLUMN IF NOT EXISTS image_url TEXT`; } catch { /* already exists */ }

        const inserted: string[] = [];
        const updated: string[] = [];
        const errors: string[] = [];

        for (const p of products) {
          try {
            const name         = String(p.name ?? "").trim();
            const sku          = String(p.sku  ?? "").trim().toUpperCase();
            if (!name || !sku) { errors.push(`Skipped: missing name or SKU`); continue; }
            const unit         = String(p.unit ?? "unit").trim();
            const unit_cost    = parseFloat(p.unit_cost ?? p.price ?? 0);
            const reorder      = parseInt(p.reorder_level ?? p.reorder ?? 5);
            const image_url    = p.image_url ?? null;
            const supplierName = String(p.supplier_name ?? p.supplier ?? "").trim();
            const orgId        = tenantCtx.orgId;

            // Find or create supplier
            let supplier_id: number | null = null;
            if (supplierName) {
              const [existingSup] = await db`SELECT id FROM inv_suppliers WHERE org_id = ${orgId} AND name = ${supplierName} LIMIT 1`;
              if (existingSup) {
                supplier_id = existingSup.id;
              } else {
                const [newSup] = await db`INSERT INTO inv_suppliers (org_id, name, email, terms) VALUES (${orgId}, ${supplierName}, '', 'Net 30') RETURNING id`;
                supplier_id = newSup.id;
              }
            }

            // Upsert product
            const [existing] = await db`SELECT id FROM inv_products WHERE org_id = ${orgId} AND sku = ${sku}`;
            if (existing) {
              await db`UPDATE inv_products SET name=${name}, unit=${unit}, unit_cost=${unit_cost}, reorder_level=${reorder}, image_url=${image_url}${supplier_id ? db`, supplier_id=${supplier_id}` : db``} WHERE sku=${sku} AND org_id=${orgId}`;
              updated.push(sku);
            } else {
              await db`INSERT INTO inv_products (org_id, name, sku, unit, unit_cost, reorder_level, supplier_id, image_url) VALUES (${orgId}, ${name}, ${sku}, ${unit}, ${unit_cost}, ${reorder}, ${supplier_id}, ${image_url})`;
              inserted.push(sku);
            }
          } catch (e: any) {
            errors.push(`${p.sku ?? "?"}: ${e.message}`);
          }
        }

        const results = { inserted: inserted.length, updated: updated.length, errors };

        await sql.end();
        return Response.json({ ok: true, ...results }, { headers: { "Access-Control-Allow-Origin": "*" } });
      } catch (e: any) {
        return Response.json({ error: e.message ?? "Import failed" }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
      }
    }

    return new Response("Not found", { status: 404 });
  },

  // ── Queue consumer: price-imports (Extra 2: Queues) ───────────────────────
  async queue(batch: MessageBatch<PriceImportMessage>, env: Env): Promise<void> {
    const connStr = env.HYPERDRIVE?.connectionString ?? env.NEON_URL;
    const sql = postgres(connStr, { max: 1, fetch_types: false });

    for (const msg of batch.messages) {
      const { importId, batchIndex, rows, orgId, userId, supplierId } = msg.body;
      try {
        // Authority at run-time: re-verify user is still active
        const user = await getUserById(env.DB, userId);
        if (!user || user.tenant_id !== orgId || user.role === "removed") {
          await sql.begin(async (tx) => {
            await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
            await tx`UPDATE inv_price_imports SET status = 'refused', finished_at = NOW() WHERE id = ${importId}`;
          });
          msg.ack(); continue;
        }

        let doneCount = 0;
        const rowErrors: { rowNumber: number; reason: string }[] = [];

        await sql.begin(async (tx) => {
          await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
          for (let i = 0; i < rows.length; i++) {
            const globalRowNum = batchIndex * 50 + i + 2;
            const [sku, unit_cost_str] = rows[i];
            if (!sku || !unit_cost_str) { rowErrors.push({ rowNumber: globalRowNum, reason: "Missing sku or unit_cost" }); continue; }
            const unit_cost = parseFloat(unit_cost_str);
            if (isNaN(unit_cost) || unit_cost <= 0) { rowErrors.push({ rowNumber: globalRowNum, reason: `Invalid unit_cost: ${unit_cost_str}` }); continue; }
            try {
              const updated = await tx`UPDATE inv_products SET unit_cost = ${unit_cost}${supplierId ? tx`, supplier_id = ${supplierId}` : tx``} WHERE sku = ${sku} AND org_id = ${orgId} RETURNING id`;
              if (updated.length === 0) { rowErrors.push({ rowNumber: globalRowNum, reason: `SKU not found: ${sku}` }); continue; }
              doneCount++;
            } catch (e: any) { rowErrors.push({ rowNumber: globalRowNum, reason: e?.message ?? "Error" }); }
          }
          await tx`UPDATE inv_price_imports SET done_rows = done_rows + ${doneCount}, failed_rows = failed_rows + ${rowErrors.length} WHERE id = ${importId}`;
          for (const e of rowErrors) {
            await tx`INSERT INTO inv_price_import_errors (import_id, row_number, reason) VALUES (${importId}, ${e.rowNumber}, ${e.reason})`;
          }
          const [current] = await tx`SELECT total_rows, done_rows, failed_rows FROM inv_price_imports WHERE id = ${importId}`;
          if ((Number(current.done_rows) + Number(current.failed_rows)) >= Number(current.total_rows)) {
            await tx`UPDATE inv_price_imports SET status = 'done', finished_at = NOW() WHERE id = ${importId}`;
          }
        });
        msg.ack();
      } catch (err: any) {
        console.error(`Price import ${importId} batch ${batchIndex}: ${err?.message}`);
        msg.retry();
      }
    }
  },
};
