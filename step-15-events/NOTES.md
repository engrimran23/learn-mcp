# Step 15 — Events

**Live MCP URL:** https://learn-mcp-step-15.stockroom-imran.workers.dev/mcp

## What was built

Two domain events over the MCP Events extension (`io.modelcontextprotocol/events`):

| Event | Trigger | Payload |
|-------|---------|---------|
| `order.created` | Every successful `create_order` or `submit_draft` | `order_id`, `total`, `customer_name`, `order_date` |
| `sales.threshold_reached` | Monthly revenue first crosses `sales_threshold` | `month`, `total`, `threshold` |

### Architecture

- **Queue delivery**: Events are published to the `order-events` Cloudflare Queue from `create_order`/`submit_draft` so the tool call returns immediately (non-blocking). The queue consumer stores each event in the Neon `events` table.
- **Threshold deduplication**: After storing `order.created`, the consumer checks if monthly revenue now exceeds the company's `sales_threshold`. If so, and no `sales.threshold_reached` event exists yet for this org+month, one is inserted directly. This avoids re-firing the threshold alert for the same month.
- **Tenant isolation**: Every event carries `org_id` and all queries go through `forTenant()` with RLS enforced. Events from one company can never appear in another company's poll or tool results.
- **Subscriptions**: Stored per-user in the UserState Durable Object (step 11). `subscribe_events` / `unsubscribe_events` tools manage them.
- **Event IDs**: Each event gets a unique ID via `generateId()`. The events table has `ON CONFLICT (id) DO NOTHING` so duplicate deliveries are safely ignored.

### Events extension client support (Nov 2026)

From the [MCP client support matrix](https://modelcontextprotocol.io/extensions/client-matrix):

- **Claude** — No Events extension support yet. The rest of the server works normally. Use `list_recent_events` as the fallback.
- **ChatGPT** — Webhook-only Events support. Poll and push delivery are not available. Use `list_recent_events` as the fallback.

Because neither client supports polling, the **primary way to see events is the `list_recent_events` tool**, which reads the same `events` table directly.

### New tools

| Tool | Purpose |
|------|---------|
| `list_recent_events` | List recent `order.created` and `sales.threshold_reached` events. Fallback for clients without Events support. |
| `subscribe_events` | Subscribe to event types (poll or webhook delivery). Returns a subscription ID. |
| `unsubscribe_events` | Remove a subscription. |

### New HTTP endpoints (Events extension)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/events/subscriptions` | POST | Create a subscription |
| `/events/subscriptions` | GET | List subscriptions |
| `/events/subscriptions/{id}` | DELETE | Remove a subscription |
| `/events/poll?since=ISO` | GET | Poll for events since a timestamp |

## Testing

### Trigger order.created
Use `create_order` with a valid customer and product — the event appears in `list_recent_events` within seconds.

### Trigger sales.threshold_reached
1. Call `get_company_settings` to see the current `sales_threshold` (default 100,000 PKR).
2. Create enough orders to push monthly revenue above that value.
3. Call `list_recent_events` and filter by `sales.threshold_reached`.

### Tenant isolation test
Events from Company A are never visible to Company B. The `events` table has RLS policy `org_id = current_setting('app.tenant_id', true)` enforced on every query.

## Infrastructure

- **Neon branch**: reuses step-14 branch (`br-gentle-morning-bd31jekb`) — events table added additively
- **Hyperdrive**: reuses step-14 config (`b6b049fbe0584307a78fd1a0ba291c0d`)
- **New Cloudflare Queue**: `order-events` (producer + consumer on this Worker)
- **Workflow**: renamed to `sales-report-15` to avoid colliding with step-14's `sales-report`

## Reflection

**What I learned**: Domain events are most useful when the client can receive them without polling. The MCP Events extension defines subscriptions, polling and webhook delivery � but neither Claude nor ChatGPT supported it at build time, so `list_recent_events` as a fallback tool was the only way users actually see events today. Publishing via Queue (non-blocking) and storing in Neon (queryable) is still the right architecture: once client support lands, the delivery layer upgrades without changing the event production or storage.

**What was hard**: Threshold deduplication. After each `order.created` event, the consumer checks whether monthly revenue now exceeds the threshold. The check must be idempotent: the threshold event should fire exactly once per org+month, even if the consumer retries. `ON CONFLICT (org_id, month) DO NOTHING` on the threshold event insert was the fix.

**What I will learn next**: Security hardening � specifically HMAC-signed two-step confirmation for destructive actions, and structured audit logging so there is a record of every write.
