# Architecture — Step 20: Billing and Distribution

## Overview

Extends step 19 with Stripe billing and a per-company usage Durable Object. Adds three billing plans (Free / Pro / Team) with monthly tool-call limits enforced at the Worker level.

## Request flow

```
POST /mcp  → resolveTenant() → TenantContext
  → buildMcpServer()
  → tool call → checkRateLimit(userState)   ← per-user 20 write-calls/min
              → callCompanyUsage(companyUsage, "increment")  ← plan limit check
  ← 429 if plan limit exceeded

POST /stripe/webhook → verify HMAC signature + 5-min timestamp window
  → handle checkout.session.completed → upgrade company plan in D1
  → handle customer.subscription.deleted → downgrade to free
```

## External services

| Service | Binding | Purpose |
|---------|---------|---------|
| Cloudflare D1 | `DB` | Auth + plan records (`company_plans` table) |
| Neon (via Hyperdrive) | `HYPERDRIVE` | Multi-tenant sales data |
| Workers AI | `AI` | Semantic search |
| Durable Object | `USER_STATE` | Per-user draft state and rate limiting |
| Durable Object | `COMPANY_USAGE` | Monthly tool-call counter per company |
| Queue (producer) | `ORDER_IMPORTS` | Bulk CSV import |
| Queue (producer) | `ORDER_EVENTS` | Domain events |
| Cloudflare Workflow | `SALES_REPORT` | Async report workflow |
| Stripe | — | Checkout sessions and subscription webhooks |

Secrets: `NEON_URL`, `HMAC_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.

## Billing plans

| Plan | Monthly calls | Price |
|------|--------------|-------|
| Free | 100 | $0 |
| Pro | 1,000 | $29/mo |
| Team | 10,000 | $99/mo |

Plan is stored in `company_plans` (D1). `COMPANY_USAGE` Durable Object tracks usage; resets at start of each month.

## Webhook security

```typescript
// Stripe signature check
const sig = request.headers.get("stripe-signature");
stripe.webhooks.constructEvent(body, sig, STRIPE_WEBHOOK_SECRET);

// Replay attack prevention: timestamp within 5-minute window
const eventAge = Math.floor(Date.now() / 1000) - event.created;
if (eventAge > 300) return new Response("Webhook too old", { status: 400 });
```

## Tenant isolation

Identical to step 19: `forTenant()` + RLS + `org_id` guards on all writes.

## Distribution

`/dist/` endpoint serves a static landing page. Workers can serve static assets directly without a separate CDN. Release checklist in `RELEASE_CHECKLIST.md`; distribution notes in `DISTRIBUTION.md`.
