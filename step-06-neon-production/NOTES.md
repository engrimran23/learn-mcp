# Step 06: Neon Production — Hyperdrive, RLS and Write Tools

## Live MCP URL

https://learn-mcp-step-06.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-06-neon-production
npm install
npm run dev
```

Add your Neon connection string to `.dev.vars`:
```
NEON_URL=postgresql://...
```

## How to deploy

```bash
node migrate.mjs        # run schema + RLS migrations
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### Hyperdrive
- Cloudflare Hyperdrive (`learn-mcp-step-06-hyperdrive`) pools connections in front of the Neon step-06 branch
- Uses `postgres` package (TCP) with `nodejs_compat` flag
- Caching is implicitly disabled for all queries because every tool call runs inside a transaction

### Row-Level Security
- `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` on all 5 business tables
- Policy on `customers`, `categories`, `products`, `orders`: `org_id = current_setting('app.tenant_id', true)`
- Policy on `order_items` (no org_id): `order_id IN (SELECT id FROM orders WHERE org_id = current_setting(...))`
- A query with no `app.tenant_id` set sees zero rows (failing closed)

### forTenant() helper
- Every tool call opens a transaction and calls `set_config('app.tenant_id', tenantId, true)` with `is_local=true`
- This means the setting expires at the end of the transaction — a pooled connection never leaks one tenant's ID to the next request

### New tools
- `list_orders` — cursor pagination, filters by customer name, product name, date range
- `get_sales_summary` — totals grouped by month, product, or customer
- `create_order` — validated, transactional, copies current product price as unit_price_at_sale

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅
