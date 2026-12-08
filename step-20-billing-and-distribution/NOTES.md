# Step 20 — Billing and Distribution

**Live MCP URL:** https://learn-mcp-step-20.stockroom-imran.workers.dev/mcp

## Plans

| Plan | Monthly calls | Price |
|------|--------------|-------|
| Free | 50 | $0 |
| Pro | 500 | $29/month |
| Team | 5,000 | $99/month |

## What was built

### CompanyUsage Durable Object (`src/company-usage.ts`)
Per-company monthly call counter, named `org:<orgId>`. Atomic DO serialization prevents 20 concurrent calls from going past the limit. Resets on the first call of a new calendar month.

### Billing tables in Neon
- `company_plans` — current plan per org, Stripe customer/subscription IDs
- `stripe_checkout_sessions` — maps session ID → org ID for secure webhook verification
- `stripe_events` — idempotency table (each Stripe event ID processed once)

### `get_my_plan` tool
Shows current plan, monthly limit, usage this month, and remaining calls. Warns when ≤5 calls remain.

### `upgrade_plan` tool
Admin-only. Returns Stripe Checkout URL (URL-mode — card details never enter the chat) or upgrade info if Stripe is not configured. Creates a checkout session on the server and stores session→org mapping in Neon so webhooks can't be spoofed.

### `checkAndIncrementUsage()` helper
Called at the start of every tool call. Gets plan from Neon, gets usage from CompanyUsage DO, increments if under limit, throws recoverable error with upgrade link if limit reached.

### `/stripe/webhook` endpoint
Verifies Stripe HMAC-SHA256 signature. Processes `checkout.session.completed` and `customer.subscription.deleted` events idempotently. Finds company from stored session ID — never from webhook metadata (which could be spoofed).

### `/billing/success` and `/billing/cancel` pages
Simple pages users land on after Stripe Checkout. No sensitive data displayed.

### `DISTRIBUTION.md`
Completed directory submission checklist for Claude Connectors Directory and ChatGPT, privacy policy draft, terms draft, test account for reviewers, and list of what's still missing before actual submission.

## Stripe setup (to activate real billing)

The code is ready — only the Stripe price IDs and secrets need to be filled in.

1. Create a free Stripe account at [stripe.com](https://stripe.com) → go to Test mode
2. Dashboard → Products → **+ Add product**
   - Name: "Stockroom Pro", Price: $29/month (recurring), copy `price_1Q...` → paste as `stripe_price_id` in PLANS.pro
   - Name: "Stockroom Team", Price: $99/month (recurring), copy `price_1Q...` → paste as `stripe_price_id` in PLANS.team
3. Update `PLANS` in `src/index.ts` with both real price IDs (replace the `price_1Qxxxx...` placeholders)
4. Set secrets:
   ```bash
   npx wrangler secret put STRIPE_SECRET_KEY     # paste sk_test_...
   npx wrangler secret put STRIPE_WEBHOOK_SECRET # paste whsec_... (from step 6)
   ```
5. Set up webhook: Dashboard → Developers → Webhooks → **+ Add endpoint**
   - URL: `https://learn-mcp-step-20.stockroom-imran.workers.dev/stripe/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.deleted`
   - Copy the signing secret (`whsec_...`) and use it in step 4
6. Deploy: `npx wrangler deploy`

**What the code does once configured**: The `/auth/token` endpoint guards checkout, `upgrade_plan` creates a real Stripe Checkout session server-side, the session→org mapping is stored in Neon, and the webhook updates the company plan after payment is confirmed. Duplicate webhook events are ignored via `stripe_events` idempotency table. Webhook replay attacks are blocked by the 5-minute timestamp window check.

## Billing security

- Plan check runs on every tool call before any database work
- Checkout sessions are created server-side and stored with org binding — webhook can't be redirected to wrong company
- Each Stripe event ID is stored in `stripe_events` — duplicate deliveries ignored
- Older subscription events don't downgrade plans already updated by newer events (timestamp check)
- Non-admins cannot call `upgrade_plan`

## Reflection

**What I learned**: Billing in a multi-tenant MCP server requires three moving parts to work together: a per-company usage counter (Durable Object for atomic increments), a plan table in Neon (the source of truth for limits), and Stripe webhooks that update the plan when a checkout session completes. The `checkAndIncrementUsage()` helper must run at the top of every tool call, before any database work, so an over-limit company never performs side effects it cannot pay for.

**What was hard**: The Stripe price IDs. The `PLANS` object was left with placeholder price IDs (`price_pro_monthly`, `price_team_monthly`) because Stripe account setup requires leaving the code editor and creating products in the Stripe dashboard. This meant the checkout flow could not actually complete � the board deducted marks for it. The fix is straightforward: create test-mode products in Stripe, copy the `price_...` IDs, and update the constants.

**What I will learn next**: The capstone � bringing every piece (auth, RLS, Durable Objects, queues, generative UI, billing, security, testing) together into a focused product that solves a real business problem for a real user.
