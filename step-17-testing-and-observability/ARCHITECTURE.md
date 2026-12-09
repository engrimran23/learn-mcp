# Architecture — Step 17: Testing and Observability

## Overview

A Cloudflare Worker that exposes a multi-tenant MCP server with structured observability and an integration test suite that calls the live server.

## Request flow

```
MCP client → GET/POST /mcp
  → resolveTenant() — Bearer token → D1 (auth tokens) → TenantContext
  → buildMcpServer(env, ctx) — creates McpServer per request
  → WebStandardStreamableHTTPServerTransport.handleRequest()
  → tool handler → forTenant() sets app.tenant_id → Neon (RLS)
```

Auth endpoints (`/auth/*`) are handled before the MCP route and have no MCP overhead.

## External services

| Service | Binding | Purpose |
|---------|---------|---------|
| Cloudflare D1 | `DB` | Auth: users, tenants, tokens, clients, auth codes |
| Neon (via Hyperdrive) | `HYPERDRIVE` | Multi-tenant business data (orders, products, customers) |
| Workers AI | `AI` | Semantic search embeddings (`@cf/baai/bge-m3`) |
| Durable Object | `USER_STATE` | Per-user draft order state and rate limiting (20 writes/min) |
| Queue (producer) | `ORDER_IMPORTS` | Bulk order CSV import — batches of 50 rows |
| Queue (producer) | `ORDER_EVENTS` | Domain events: order.created, sales.threshold_reached |
| Cloudflare Workflow | `SALES_REPORT` | Async year-end report with human approval step |

Secret: `HMAC_SECRET` — signs elicitation confirmation tokens (5-minute expiry).

## Tenant isolation

Every Neon query runs inside `forTenant(sql, orgId, fn)` which opens a transaction and sets `app.tenant_id` via `set_config`. PostgreSQL RLS policies on each table enforce that rows with a different `org_id` are invisible. The Worker connects as the owner role (BYPASSRLS), so isolation is enforced programmatically: every write query filters on `org_id = ctx.orgId`.

## Observability

`auditLog(ctx, tool, result, detail)` writes a structured JSON line to `console.log`. Cloudflare Logpush forwards Worker logs to any SIEM. Fields: `ts`, `event: "tool_call"`, `org`, `user`, `role`, `tool`, `result`, `detail`. No secrets or full PII are logged.

## Testing

- `test/integration.test.ts` — calls the live deployed server over HTTPS
- `test/security.test.ts` — auth edge cases: PKCE enforcement, redirect_uri validation, cross-company isolation
- Tests use two pre-seeded test accounts: `test-a@stockroom-test.com` and `test-b@stockroom-test.com`
- CI: `.github/workflows/ci.yml` at repo root runs both suites against the live server

## Security decisions

- Redirect URI validated against stored client registration (dynamic client registration, RFC 7591)
- PKCE S256 enforced on token exchange
- Passwords stored as PBKDF2 + 16-byte random salt
- Elicitation confirmation tokens are HMAC-SHA256 signed and expire in 5 minutes
- Rate limit: 20 write-tool calls per user per minute (Durable Object counter)
