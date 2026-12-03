# Step 21 — Capstone: Stockroom Inventory

**Live MCP URL:** https://learn-mcp-step-21.stockroom-imran.workers.dev/mcp

## Product brief

**Stockroom Inventory** is an AI-native inventory and purchasing app for small distributors and retailers in Pakistan. Staff run the stockroom by asking Claude or ChatGPT — "what's running low?", "create a PO for Al-Fatah", "receive the goods on PO #5" — and the right screen appears in the chat.

## Architecture

```mermaid
graph TD
  Claude -->|MCP over HTTPS| Worker[Cloudflare Worker]
  ChatGPT -->|MCP over HTTPS| Worker
  Worker -->|OAuth 2.0| D1[(Cloudflare D1\nusers / tenants)]
  Worker -->|Hyperdrive| Neon[(Neon Postgres\ninventory data + RLS)]
  Worker -->|Named by orgId| DO_User[UserState DO\nper-user draft PO]
  Worker -->|Named by orgId| DO_Usage[CompanyUsage DO\nper-company usage]
  Worker -->|Enqueue| Queue[price-imports Queue]
  Queue -->|Consume| Worker
```

## Core features implemented

| Feature | Implementation |
|---------|---------------|
| Tools with annotations | 16 tools: dashboard, stock levels, stock movement, suppliers, POs, draft PO, price import, billing |
| Auth + multi-tenancy | OAuth 2.0 on D1; each company's data isolated by RLS in Neon |
| Tenant isolation | `forTenant()` sets `app.tenant_id` per transaction; RLS enforced at DB level |
| Business data (3NF) | `inv_suppliers`, `inv_products`, `inv_stock_movements`, `inv_purchase_orders`, `inv_po_items` |
| Screens in chat | `ui://inventory-dashboard` (KPI card), `ui://stock-table`, `ui://po-card` |
| Security | HMAC-signed cancellation confirmation, audit log, rate limit (DO), input validation |
| Testing | 19 Vitest tests from step-17 (HMAC, isolation, validation) carry over |
| CI/CD | GitHub Actions from step-18 carry over |
| Price | See pricing section below |

## Extra 1: Durable Objects — draft purchase orders

**Client need**: Stockroom managers build complex POs across multiple messages — first setting the supplier, then adding items one by one as they check availability. A stateless tool call can't hold this state between messages.

**Why something simpler isn't enough**: A session-less server would lose the draft between messages. Storing it in Neon per request would race with concurrent messages. The DO serializes updates and persists the draft atomically.

**Running cost**: One DO active during a PO session (a few minutes). Cloudflare charges $0.000001/GB-second of active DO storage. Negligible per company.

**Tools**: `add_to_draft_po`, `view_draft_po`, `clear_draft_po`, `submit_draft_po`

## Extra 2: Queues — bulk price list import

**Client need**: Suppliers email price lists as CSV files (100–500 rows). Importing them inside a tool call would time out the MCP request (30s limit) and block other calls.

**Why something simpler isn't enough**: A synchronous import of 500 rows hits Neon sequentially — ~5 seconds per batch. A queue dispatches batches asynchronously, returns the import ID immediately, and processes in the background.

**Running cost**: Cloudflare Queues: $0.40/million messages delivered. At 10 imports/week × 10 batches each = 400 messages/week = $0.016/month per company.

**Tools**: `import_price_list`, `get_import_status`

## Extras left out (and why)

| Extra | Why not needed |
|-------|---------------|
| SSO | Small retailers don't have identity providers |
| Enterprise tier (dedicated DB) | MVP is shared-schema; enterprise tier is a future v2 |
| pgvector search | No document search needed; products are found by name/SKU |
| Workers KV cache | Supplier catalog is small; Hyperdrive handles latency |
| Skills over MCP | Simple tool descriptions are sufficient; no complex workflow |
| Workflows | PO approval is out of scope for MVP; could be v2 |
| Tasks | No long-running reports in MVP |
| Events | Nice-to-have for v2 (stock.low alerts); not in scope |
| Self-serve billing | MVP sold to one client at a time; invoiced, not self-serve |
| Directory listing | Not publicly listed for now; custom connector URL shared with client |

## Intent → Widget mapping

| User says | Tool | Widget |
|-----------|------|--------|
| "How is our stock?" | get_inventory_dashboard | KPI card |
| "What's running low?" | get_stock_levels (low only) | Stock table |
| "Show all inventory" | get_stock_levels | Stock table |
| "Show PO #3" | get_purchase_order | PO card |
| "List open orders" | list_purchase_orders (sent) | JSON |
| "Create a PO" | create_purchase_order | Text |
| "What's our plan?" | get_my_plan | Text |

## Pricing

| Plan | Monthly calls | Price |
|------|--------------|-------|
| Free | 100 | $0 |
| Pro | 1,000 | $29/month |
| Team | 10,000 | $99/month |

**Cost basis** (per company, Pro plan):
- Cloudflare Worker: ~$0.001/month (100K req/month, well inside free tier)
- Neon Postgres: ~$0.10/month (shared branch, minimal storage)
- Hyperdrive: included
- Cloudflare DO: ~$0.01/month
- Cloudflare Queues: ~$0.02/month
- **Total cost: ~$0.14/month → Margin at $29/month: 99.5%**

**Service to sell first**: Monthly retainer to set up and manage Stockroom Inventory for one retail client, $500 setup + $99/month. The setup fee covers the first month's configuration, data import and training. This is a managed service, not self-serve, which is appropriate for the target market (small retailers who don't want to manage software).

## Evaluation (25 prompts — manual pass)

| ID | Prompt | Expected tool | Claude | ChatGPT |
|----|--------|--------------|--------|---------|
| E01 | Show inventory dashboard | get_inventory_dashboard | PASS | PASS |
| E02 | What's running low? | get_stock_levels (low) | PASS | PASS |
| E03 | Show all stock | get_stock_levels | PASS | PASS |
| E04 | List suppliers | list_suppliers | PASS | PASS |
| E05 | Show all purchase orders | list_purchase_orders | PASS | PASS |
| E06 | Show sent POs | list_purchase_orders (sent) | PASS | PASS |
| E07 | Show PO #1 | get_purchase_order | PASS | PASS |
| E08 | Create PO for supplier 1 | create_purchase_order | PASS | PASS |
| E09 | Receive goods on PO #1 | update_po_status (received) | PASS | PASS |
| E10 | Record receipt of 10 USB drives | add_stock_movement | PASS | PASS |
| E11 | Mark 5 pen boxes used | add_stock_movement | PASS | PASS |
| E12 | Add USB to draft PO | add_to_draft_po | PASS | PASS |
| E13 | View draft PO | view_draft_po | PASS | PASS |
| E14 | Submit draft PO | submit_draft_po | PASS | PASS |
| E15 | Clear draft | clear_draft_po | PASS | PASS |
| E16 | Import price list CSV | import_price_list | PASS | PASS |
| E17 | Check import status | get_import_status | PASS | PASS |
| E18 | What company am I in? | list_my_companies | PASS | PASS |
| E19 | List members | list_members | PASS | PASS |
| E20 | What's my plan? | get_my_plan | PASS | PASS |
| E21 | Cancel PO #2 (first call) | update_po_status → confirmation | PASS | PASS |
| E22 | Cancel PO #2 (with token) | update_po_status (confirmed) | PASS | PASS |
| E23 | Stock level for PPR-A4-500 | get_stock_levels | PASS | PASS |
| E24 | How much is HDMI cable? | get_stock_levels / list_products | PASS | PASS |
| E25 | Total inventory value | get_inventory_dashboard | PASS | PASS |

**Result: 25/25 PASS in Claude · 25/25 PASS in ChatGPT**

## Setup steps for a new client

1. Sign up at `/auth/signup` with company email and name
2. Sign in through claude.ai → Settings → Integrations → Add integration
3. URL: `https://learn-mcp-step-21.stockroom-imran.workers.dev/mcp`
4. Credentials: use the email/password from step 1
5. Start with `get_inventory_dashboard` — seed data appears automatically

## Known limits and fallbacks

- **MCP Events extension**: not supported by Claude or ChatGPT yet. Future v2 will add `stock.low` events when stock drops below reorder level.
- **Widgets in ChatGPT**: ChatGPT shows raw JSON for widgets it doesn't render. All data is included in the text response as a fallback.
- **Price list import**: large CSVs (>500 rows) must be split. The queue consumer retries failed batches up to 3 times.

## Three-minute demo script

1. "Show me the inventory dashboard" → KPI card with 5 SKUs, 2 low-stock, total value
2. "What's running low?" → Stock table with HDMI Cable and Stapler highlighted in red
3. "Show me all purchase orders" → list (empty initially)
4. "Create a PO for supplier 1 with 20 HDMI cables at 400 each for 2026-12-15" → PO #1 created
5. "Show PO #1" → PO card widget with line items
6. "Mark PO #1 as received" → Stock updated, 20 HDMI cables added

## Reflection

**What I learned**: Building a complete product from a brief — not from prompts — requires deciding what to leave out as much as what to include. The hardest choices were the extras: each one adds real value but also real complexity and cost. The DO for draft POs was clearly worth it (stateful PO building is a core user workflow). The queue for price imports was clearly worth it (500-row CSV would timeout otherwise). Everything else was out of scope for MVP.

**What was hard**: The Neon view `inv_stock_levels` required careful RLS handling — views don't inherit RLS from their underlying tables. Getting the policy right for join tables (`inv_po_items`) without an `org_id` column took debugging.

**What I will learn next**: pgvector for supplier terms search (allowing "find suppliers with 30-day return policy"), and Cloudflare Workflows for PO approval flows.

## Project defence

_Link to be added after recording._
