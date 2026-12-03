# Distribution — Stockroom MCP Server (Step 20)

## Plans

| Plan | Monthly calls | Price | Stripe Price ID |
|------|--------------|-------|----------------|
| Free | 50 | $0 | — |
| Pro | 500 | $29/month | price_pro_placeholder |
| Team | 5,000 | $99/month | price_team_placeholder |

Usage is counted per company per calendar month in a CompanyUsage Durable Object named `org:<orgId>`. Each tool call increments the counter atomically before executing. When the limit is reached the server returns a recoverable error with an upgrade link.

## Directory submission checklist (Claude Connectors Directory)

Based on [Claude's review criteria](https://claude.com/docs/connectors/building/review-criteria):

- [x] Server is deployed and the `/mcp` URL responds
- [x] OAuth 2.0 authorization is implemented (`/auth/authorize`, `/auth/token`, `/auth/signup`)
- [x] Every tool call is authenticated — unauthenticated requests return 401
- [x] Tenant isolation: every tool is scoped to the caller's company via RLS
- [x] No secrets in committed files (`.dev.vars.example` only)
- [x] Tool descriptions are clear and help the model choose the right tool
- [x] Widgets use approved-parts approach (pre-built HTML, no model-generated code)
- [x] Sensitive actions require confirmation (remove_member uses HMAC-signed two-call pattern)
- [x] Prompt injection markers in tool results that return user data
- [x] Rate limiting: 20 write-tool calls/minute per user
- [x] Audit log: structured JSON per tool call
- [x] NOTES.md documents the server's purpose and all tools
- [ ] Privacy policy URL (see draft below)
- [ ] Terms of service URL (see draft below)
- [ ] Test account credentials for reviewer (see below)
- [ ] Screenshots (2–4, see below)
- [ ] Logo (512×512 PNG)

## Privacy policy (draft)

**Stockroom MCP Server — Privacy Policy**

Last updated: 2026-12-03

**What we collect**: Company name, user email addresses, order data and sales records entered by users. We do not collect payment card numbers (handled by Stripe).

**How we use it**: To provide the Stockroom sales management service. Data is never sold or shared with third parties except Stripe (for billing) and Cloudflare (for hosting).

**Data storage**: Data is stored in Neon Postgres (US East) and Cloudflare (global edge). Each company's data is isolated by row-level security.

**Retention**: Data is retained while a company account is active. Users may request deletion by contacting support.

**Contact**: engrimran23@gmail.com

## Terms of service (draft)

**Stockroom MCP Server — Terms of Service**

By using this service you agree to: (1) use it only for lawful business purposes, (2) not attempt to access other companies' data, (3) keep your credentials secure. We may terminate access for violations.

## Test account for directory reviewers

- **Server URL**: https://learn-mcp-step-20.stockroom-imran.workers.dev/mcp
- **Email**: imran@stockroom.com
- **Password**: password123
- **Role**: Admin
- **Plan**: Free (50 calls/month)
- **Sample data**: 3 customers (Karachi Foods, Lahore Traders, Islamabad Corp), 5 products, seed orders

**Suggested test flow**:
1. Connect to the server and sign in
2. Call `get_my_plan` — see Free plan, usage count
3. Call `get_kpi_dashboard` — see KPI widget
4. Call `list_orders` — see orders table
5. Call `get_sales_summary group_by: "product"` — see bar chart
6. Call `upgrade_plan target_plan: "pro"` — see upgrade options

## Screenshots needed

1. `get_kpi_dashboard` widget in Claude (KPI card showing revenue, orders, top product, top customer)
2. `get_sales_summary` chart widget in Claude
3. `get_my_plan` output showing plan and usage
4. `list_orders` table widget in Claude

## Claude Connectors Directory vs custom connector

For a single client: share a **custom connector URL** directly. No submission required.

For public listing: submit to the **Claude Connectors Directory** using the checklist above. The directory badge signals to users that the server passed Anthropic's review.

## ChatGPT plugin submission

ChatGPT's plugin directory accepts plugins built on MCP servers. Requirements:
- OpenAPI spec or plugin manifest at `/.well-known/ai-plugin.json`
- Logo at `/.well-known/logo.png`
- Privacy policy and terms URLs

The server currently does not expose an OpenAPI spec — this would need to be added before ChatGPT plugin submission.

## What's still missing before submission

1. Real Stripe price IDs (replace `price_pro_placeholder` and `price_team_placeholder`)
2. Hosted privacy policy and terms pages
3. Logo file (512×512 PNG)
4. 2–4 screenshots at required dimensions
5. OpenAPI spec for ChatGPT submission
