# Step 11: Per-User State with Durable Objects

## Live MCP URL

https://learn-mcp-step-11.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-11-durable-objects
npm install
node build-widgets.mjs
npm run dev
```

## How to deploy

```bash
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### UserState Durable Object
- One `UserState` object per signed-in user, named `org:<orgId>:user:<userId>`
- Naming enforces tenant isolation — users in different companies with the same user ID never share an object
- State is strongly consistent: all requests for one name reach one object

### Draft order tools
- `add_to_draft` — add items to a draft order across multiple messages; set customer and date separately
- `view_draft` — review the current draft before submitting
- `clear_draft` — discard the draft without submitting
- `submit_draft` — validate the draft, write the order to Neon via `create_order` logic, clear the draft only after the order is saved

### Per-user rate limit
- 20 write-tool calls per user per minute, tracked in `UserState` storage
- All write tools check the rate limit first and return a clear, recoverable error with `retryAfter` seconds when exceeded
- Write tools covered: `add_to_draft`, `clear_draft`, `submit_draft`, `create_order`, `update_company_settings`, `invite_member`, `remove_member`, `update_company_playbook`, `add_policy_document`, `seed_product_embeddings`

### Alarm-based cleanup
- After each `add_to_draft` call, the alarm is reset to 24 hours from now
- If the draft is not touched for 24 hours, the alarm fires and clears it automatically

### Key design decisions
- The `/mcp` handler stays stateless (`createMcpHandler` / `WebStandardStreamableHTTPServerTransport`); all cross-request state lives in the DO
- Rate-limit window and count are stored in DO storage, not Workers KV — exact consistency required
- Draft is cleared only after `submit_draft` confirms the Neon insert, preventing lost orders on failure

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅

## Test prompts

**Build and submit a draft:**
1. "Start a draft order for ali@karachifoods.com dated 2026-12-01"
2. "Add 2 laptops to the draft"
3. "Also add 5 notebook packs"
4. "Show me the draft"
5. "Submit the draft order"

**Trigger the rate limit:**
- Call any write tool more than 20 times in a minute — you'll see: "Rate limit exceeded (20 write-tool calls per minute). Try again in X seconds."

## Reflection

**What I learned**: Durable Objects solve the problem of "where does state go between requests?" in a stateless Worker. The DO's naming convention (`org:<orgId>:user:<userId>`) is the isolation mechanism � two users with the same ID in different companies get different DO instances because the name includes the orgId. The alarm-based cleanup pattern (reset to 24 hours on every write, fire-and-clear on expiry) is a clean way to expire draft state without a cron job.

**What was hard**: The rate limiter. Storing the call count and window start in DO storage is correct, but the first version reset the window on every call instead of only when the window expired. Getting the "has the window rolled over?" check right required thinking carefully about the wall-clock time, not just incrementing a counter.

**What I will learn next**: Cloudflare Queues � for bulk operations (like CSV imports) that would timeout if run synchronously inside a tool call.
