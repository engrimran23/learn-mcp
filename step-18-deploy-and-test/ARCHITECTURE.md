# Architecture — Step 18: Deploy and Test

## Overview

Extends step 17 with a full three-environment deployment pipeline (dev → staging → production) using Wrangler environments. Each environment is an independent Cloudflare Worker deployment with its own secrets and can point to its own Neon branch.

## Request flow

Identical to step 17 — see step-17 ARCHITECTURE.md for the per-request flow.

## Environments

| Environment | Worker name | D1 | Hyperdrive | Notes |
|-------------|-------------|-----|------------|-------|
| dev | `learn-mcp-step-18` | shared | shared | Local `wrangler dev` |
| staging | `learn-mcp-step-18-staging` | shared | shared | `wrangler deploy --env staging` |
| production | `learn-mcp-step-18-production` | shared | shared | `wrangler deploy --env production` |

In a production setup each environment would have its own D1 database ID and a separate Neon branch with its own Hyperdrive config. The current setup shares infrastructure across environments (single Cloudflare account).

## External services

| Service | Binding | Purpose |
|---------|---------|---------|
| Cloudflare D1 | `DB` | Auth database — shared across environments |
| Neon (via Hyperdrive) | `HYPERDRIVE` | Multi-tenant business data |
| Workers AI | `AI` | Semantic search (`@cf/baai/bge-m3`) |
| Durable Object | `USER_STATE` | Per-user state and rate limiting |
| Queue (producer) | `ORDER_IMPORTS` | Bulk order import |
| Queue (producer) | `ORDER_EVENTS` | Domain events |
| Cloudflare Workflow | `SALES_REPORT` | Async report workflow |

Secrets per environment (set with `wrangler secret put X --env <env>`): `NEON_URL`, `HMAC_SECRET`.

## Tenant isolation

Identical to step 17: `forTenant()` sets `app.tenant_id` per transaction; RLS policies enforce row-level isolation; every write checks `org_id = ctx.orgId` programmatically.

## CI/CD

`.github/workflows/ci.yml` (repo root) runs three jobs:
1. `security-tests` — auth edge-case tests against the live server
2. `integration-tests` — full tool suite against the live server
3. `step17-tests` — step-17 integration tests

All jobs run on `push` to `main` and use the live deployed URLs (no mocking).

## Observability

Structured JSON audit logs via `console.log`. Cloudflare Logpush can forward to any SIEM. See step-17 ARCHITECTURE.md for field details.
