# Cross-Client Test Plan — Stockroom MCP Server

Run this checklist in each client after every production release.

## Setup

| Client | URL to connect |
|--------|---------------|
| claude.ai | https://learn-mcp-step-18.stockroom-imran.workers.dev/mcp |
| ChatGPT | https://learn-mcp-step-18.stockroom-imran.workers.dev/mcp |

Sign in as: `imran@stockroom.com` / `password123`

---

## 1. Authentication

- [ ] Server requires sign-in (401 without token)
- [ ] Sign-in flow completes and tools are listed

## 2. Company tools

- [ ] `list_my_companies` — returns company name and role
- [ ] `get_company_settings` — returns currency, fiscal_year_start, sales_threshold
- [ ] `update_company_settings` — admin only; member gets "Only admins can update"

## 3. Orders

- [ ] `list_orders` — returns orders table widget in Claude; JSON in ChatGPT
- [ ] `list_orders` with `customer_name` filter — filters correctly
- [ ] `create_order` — creates order, returns order_id and total
- [ ] `show_order_form` — renders form widget in Claude; HTML in ChatGPT

## 4. Sales analytics

- [ ] `get_sales_summary group_by: "month"` — chart widget in Claude; JSON in ChatGPT
- [ ] `get_sales_summary group_by: "product"` — chart widget
- [ ] `get_sales_summary group_by: "customer"` — chart widget
- [ ] `answer_business_question average_order_value` — returns numeric result

## 5. Semantic search

- [ ] `find_products` — returns ranked products by semantic similarity
- [ ] `search_sales_policy` — returns policy passages or abstains

## 6. Draft orders

- [ ] `add_to_draft` — sets customer and date
- [ ] `view_draft` — shows current draft
- [ ] `submit_draft` — creates order and clears draft
- [ ] `clear_draft` — discards draft

## 7. Security controls

- [ ] `remove_member` (first call) — returns warning + request_state token, does NOT remove
- [ ] `remove_member` with wrong `confirm_user_id` — refused
- [ ] `add_policy_document` with `doc_name: "../../etc"` — Zod rejects it
- [ ] `list_recent_events` — `security_note` field present in result

## 8. Events

- [ ] `list_recent_events` — returns events after create_order (allow ~5 seconds)
- [ ] `subscribe_events` — returns subscription ID

## 9. Background jobs

- [ ] `bulk_import_orders` — returns import_id immediately
- [ ] `get_import_status` with import_id — shows progress
- [ ] `start_sales_report` — returns report_id / task handle

## 10. Rate limiting

- [ ] 20 write-tool calls per minute enforced (21st returns rate limit error)

---

## Client-specific notes

| Feature | Claude | ChatGPT |
|---------|--------|---------|
| Widgets (orders table, chart) | Renders inline | Shows raw JSON |
| Order form widget | Renders inline | Shows raw HTML |
| Rate limiting | Works | Works |
| Events poll | Supported (via tool) | Supported (via tool) |
| MCP Events extension | Not yet supported | Webhook-only |
