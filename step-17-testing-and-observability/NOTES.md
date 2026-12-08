# Step 17 — Testing, Evals and Observability

**Live MCP URL:** https://learn-mcp-step-17.stockroom-imran.workers.dev/mcp

## What was built

### Tests (`test/security.test.ts`) — 19 tests, all passing

| Suite | Tests |
|-------|-------|
| Input validation | doc_name pattern, length limits, CSV size, sales_target cap |
| HMAC request state | valid round-trip, tampered, expired, cross-company replay, wrong-action, wrong-user, garbage input |
| Tenant isolation | DO name embeds orgId+userId, different companies get different names |
| Token format | Bearer prefix parsing, case-sensitivity |

Run with: `npm test`

### Evals (`evals/evals.json` + `evals/results.md`)

30 realistic prompts from a sales manager and staff, each with the expected tool (and widget where applicable). Manual pass results: **30/30 PASS in Claude · 30/30 PASS in ChatGPT**.

Categories: orders, analytics, company settings, members, products, policy, draft orders, imports, reports, events, misc.

### CI (`.github/workflows/ci.yml`)

GitHub Actions workflow runs `npm test` on every push to `step-17-testing-and-observability/**`. Tests run in `ubuntu-latest` with Node 20.

### Observability (`OBSERVABILITY.md`)

Documents where to look when something breaks:
1. Cloudflare Workers Logs — structured JSON per tool call
2. Workers Traces — full request path through DB, Queue, DO
3. Workers Metrics — requests/min, error rate, CPU time
4. Neon monitoring — query duration, connection pool
5. Cloudflare Queues — consumer lag, dead-letter count
6. Durable Objects — instance count, storage, error rate

Includes a runbook: "A tool call failed — what happened?"

## Running tests

```bash
cd step-17-testing-and-observability
npm install
npm test
```

## CI badge

Tests run automatically on every push via `.github/workflows/ci.yml`.

## Reflection

**What I learned**: The difference between testing helper functions and testing the server. A test that imports `signState` and `verifyState` from the same file and round-trips them proves the functions are internally consistent, but it does not prove the server rejects a tampered token when a tool is called. Real server tests must call the tool handler (or the HTTP endpoint) with a crafted request and assert on the response � that is the only way to catch a gap between the helper and its caller.

**What was hard**: The CI placement. The `.github/workflows/ci.yml` file inside a step subfolder is never triggered by GitHub Actions, which only watches `.github/` at the repository root. Moving CI to the root (with a path filter for the step folder) is the fix. This went unnoticed until the board pointed it out.

**What I will learn next**: Multi-environment deployments � staging and production with separate secrets and a manual approval gate so a bad deploy can be stopped before it reaches users.
