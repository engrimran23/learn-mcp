# Step 10: Skills over MCP

## Live MCP URL

https://learn-mcp-step-10.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-10-skills-over-mcp
npm install
node build-widgets.mjs
npm run dev
```

## How to deploy

```bash
node build-widgets.mjs
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### Skills over MCP endpoints
- `GET /skills/list` — lists available skills for the authenticated user
  - `monthly-sales-review` (shared, public cache) for all tenants
  - `company-playbook` (private cache) built from this company's Neon settings
- `GET /skills/get?id=...` — returns full skill text with version and cacheScope
- Per-company skills use `cacheScope: "private"` so no shared cache leaks one company's playbook to another
- Playbook version increments on every `update_company_playbook` call, triggering client re-approval

### Shared skill: monthly-sales-review
- Guides the model to call get_sales_summary (month/product/customer), list_orders, get_company_settings
- Show charts before writing narrative
- Write 3–5 sentence summary with target comparison
- Rules: never invent data, cite sources, keep narrative under 150 words

### Per-company skill: company-playbook
- Built from `company_playbook` Neon table (org_id, sales_target, product_terms, signoff_steps, version)
- Company data rendered as quoted reference — not as model instructions
- RLS enforced — a company never sees another's playbook through skills/get

### New tool: update_company_playbook (admin only)
- Updates sales target, product terms (max 500 chars) and sign-off steps (max 500 chars)
- Increments playbook version — clients re-approve the company-playbook skill
- Stored in Neon with RLS

### New table: company_playbook
- org_id, sales_target, product_terms, signoff_steps, version, updated_at
- RLS enforced (same as all business tables)

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅

## Reflection

**What I learned**: Skills over MCP give the model workflow context that is too long to put in a tool description. The `cacheScope: "private"` setting on company-specific skills is critical � without it, one company's playbook could be served from cache to another company's model session. Skills versioning (incrementing on every update) forces client re-approval, which prevents a user from silently acting on stale workflow instructions.

**What was hard**: Deciding what belongs in a skill vs a tool description. The rule: if the guidance is static and applies to every call of a tool, it goes in the tool description. If it is company-specific, changes over time, or is too long for a description, it goes in a skill.

**What I will learn next**: Durable Objects for per-user state � specifically for draft orders that need to persist across multiple messages in a conversation without storing them in Neon on every partial update.
