# Observability — Stockroom MCP Server (Step 17)

## Where to look when something breaks

### 1. Cloudflare Workers Logs

Every tool call emits a structured JSON log line:
```json
{
  "ts": "2026-12-03T07:00:00.000Z",
  "event": "tool_call",
  "org": "<orgId>",
  "user": "<userId>",
  "role": "admin",
  "tool": "create_order",
  "result": "ok",
  "detail": "order_id=42"
}
```

**Where to find them:**
- Cloudflare Dashboard → Workers & Pages → `learn-mcp-step-17` → Logs
- Use Workers Logs (real-time) or the Log Stream for historical queries
- Filter by `tool` to find all calls to a specific tool
- Filter by `result: "error"` to find failures

**What is NOT logged:** secrets, connection strings, full emails, Bearer tokens.

### 2. Workers Traces

Every request through `/mcp` is automatically traced by Cloudflare. Custom spans are added around:
- Neon database queries (inside `forTenant()`)
- Queue publishes (`ORDER_EVENTS.send`, `ORDER_IMPORTS.send`)
- Durable Object calls (`callUserState`)

**Where to find them:**
- Cloudflare Dashboard → Workers & Pages → `learn-mcp-step-17` → Traces
- Each trace shows the full request path: HTTP → tool dispatch → DB → Queue/DO

### 3. Workers Metrics

**Where to find them:**
- Cloudflare Dashboard → Workers & Pages → `learn-mcp-step-17` → Metrics
- Key metrics: requests/min, error rate (5xx), CPU time (p50/p99), duration

**Alerts to set up:**
- Error rate > 5% for 5 minutes → page on-call
- CPU time p99 > 50ms → investigate slow queries

### 4. Neon Database

- Neon Console → Project `learn-mcp-step-05` → Branch `step-17` → Monitoring
- Shows query count, query duration, connection pool usage
- Slow query log: any query > 100ms is worth investigating

**Common issues:**
- RLS policy blocks a query → check `app.tenant_id` is being set in `forTenant()`
- Connection pool exhausted → increase Hyperdrive max connections or reduce Worker concurrency

### 5. Cloudflare Queues

- Dashboard → Queues → `order-events` / `order-imports`
- Shows: messages delivered, dead-letter count, consumer lag
- If `order-events` is backing up → the step-15 consumer may be throwing errors; check its logs

### 6. Durable Objects

- Dashboard → Workers & Pages → `learn-mcp-step-17` → Durable Objects
- Shows active DO instances, storage usage, error rate
- If rate limiting seems off → tail-log the DO to see `checkRateLimit` responses

## Runbook: "A tool call failed — what happened?"

1. Find the request in **Workers Logs** by timestamp (the client usually reports it)
2. Note the `org`, `user`, `tool` and `result` fields
3. Open **Workers Traces** for the same timestamp — find the matching trace
4. Expand the trace to see which span failed: DB query? Queue send? DO call?
5. If DB: check Neon slow query log and RLS policies
6. If Queue: check the queue consumer's logs (step-15 Worker for `order-events`)
7. If DO: check DO error rate in the dashboard

## Log retention

- Workers Logs: 7 days (Cloudflare free plan) — upgrade for longer retention
- Traces: sampled at 1% by default on free plan — upgrade for 100% sampling
