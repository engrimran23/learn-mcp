# Step 07: Multi-Tenant MCP Servers and Databases

## Live MCP URL

https://learn-mcp-step-07.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-07-multi-tenancy
npm install
npm run dev
```

Add your Neon connection string to `.dev.vars`:
```
NEON_URL=postgresql://...
```

## How to deploy

```bash
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### Tenant module (src/tenant.ts)
- `TenantContext` — orgId, userId, role, tier resolved from verified token
- `TenantEnvelope` — carries tenant identity through background work (queues, workflows, tasks, events)
- `tenantKey(ctx, ...parts)` — builds company-scoped KV keys: `org:<orgId>:<parts>`
- `tenantObjectName(ctx)` — builds company-scoped Durable Object names

### Membership re-check on every request
- `resolveTenant()` replaces `authenticate()` — re-reads user role from D1 on every request
- Removed members (role = 'removed') lose access on their next call, not at token expiry
- No tool accepts orgId or userId as input — the company comes from the token only

### Company tools
- `list_my_companies` — shows your company, tier and role
- `get_company_settings` — currency, fiscal year start, sales threshold (stored in Neon with RLS)
- `update_company_settings` — admin only, updates settings in Neon
- `list_members` — all active members of this company
- `invite_member` — admin only, creates new user and returns temp password
- `remove_member` — admin only, sets role to 'removed', access revoked immediately

### Isolation model
- Shared tier: shared Neon database, data separated by org_id with RLS
- Enterprise tier: dedicated Neon database (same schema, separate Hyperdrive config)
- Tier stored in D1 tenants table

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅
