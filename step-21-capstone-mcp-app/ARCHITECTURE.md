# Architecture — Step 21: Stockroom Inventory Capstone

## Overview

An AI-native inventory and procurement MCP server for small distributors and retailers. Tenants manage products, stock movements, suppliers and purchase orders. Two Cloudflare extras: Durable Objects for per-user draft POs, and Queues for bulk supplier price-list import.

## Request flow

```
MCP client → POST /mcp
  → resolveTenant() — Bearer token → D1 (auth) → TenantContext{orgId, userId, role, tier}
  → buildMcpServer(env, ctx)
    → server.resource("inventory-dashboard", "ui://inventory-dashboard", ...)
    → server.resource("stock-table", "ui://stock-table", ...)
    → server.resource("po-card", "ui://po-card", ...)
  → tool call → checkRateLimit(userState)
             → callCompanyUsage(companyUsage, "increment")
             → forTenant(sql, orgId, fn) → Neon (RLS)
             → returns content + _meta.ui.resourceUri (for widget tools)
```

## External services

| Service | Binding | Purpose |
|---------|---------|---------|
| Cloudflare D1 | `DB` | Auth: users, tenants, tokens, clients, auth codes |
| Neon (via Hyperdrive) | `HYPERDRIVE` | Inventory: products, stock, suppliers, purchase orders |
| Workers AI | `AI` | Reserved for future semantic search |
| Durable Object | `USER_STATE` | Per-user draft PO state; rate limit 20 writes/min |
| Durable Object | `COMPANY_USAGE` | Monthly MCP tool-call counter; plan enforcement |
| Queue (producer + consumer) | `PRICE_IMPORTS` | Bulk supplier price-list CSV import — batches of 50 |

Secrets: `NEON_URL`, `HMAC_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.

## Tenant isolation

Every Neon query runs inside `forTenant(sql, orgId, fn)`:
```typescript
sql.begin(async (tx) => {
  await tx`SELECT set_config('app.tenant_id', ${orgId}, true)`;
  return fn(tx);
});
```
PostgreSQL RLS policies on all inventory tables enforce `org_id = current_setting('app.tenant_id')`. The Worker connects as the owner role (BYPASSRLS), so isolation is enforced programmatically: every insert and join explicitly filters on `org_id = ctx.orgId`.

Cross-company product leak is prevented: `create_purchase_order` and `submit_draft_po` verify each `product_id` with `SELECT id FROM inv_products WHERE id = ? AND org_id = ctx.orgId` before inserting.

## Widget pipeline

```
src/widgets/InventoryDashboard.tsx  → build-widgets.mjs (esbuild)
src/widgets/StockTable.tsx          → src/widgets.ts (exports html strings)
src/widgets/PoCard.tsx              → imported in src/index.ts
```

Widget data injected at render time into `window.__MCP_DATA__` just before `</body>`. Each tool that returns a widget adds `_meta: { ui: { resourceUri: "ui://..." } }` to trigger client-side rendering.

## Queue consumer (price-list import)

The same Worker handles both producing and consuming `PRICE_IMPORTS`:
```
Tool: import_price_list → splits CSV → sends batches → returns import ID
Queue consumer: queue(batch, env) → updates inv_products.unit_cost by SKU
```
Each batch is processed inside a Neon transaction with `org_id` isolation. Row-level errors are stored in `inv_price_import_errors` without failing the whole batch.

## Billing

Three plans (Free/Pro/Team). `COMPANY_USAGE` Durable Object tracks monthly calls. Stripe webhooks upgrade/downgrade the plan stored in D1 `company_plans`. Webhook timestamp validated within 5-minute window to prevent replay attacks.

## Security

- PKCE S256 enforced on every token exchange
- `redirect_uri` validated against stored dynamic client registration
- Passwords: PBKDF2 + 16-byte random salt
- Destructive actions (cancel PO, remove member) require HMAC-signed two-step confirmation
- Rate limit: 20 write-tool calls per user per minute
- Structured audit log on every tool call: `org`, `user`, `role`, `tool`, `result`
