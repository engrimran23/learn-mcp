# Release Checklist — Stockroom MCP Server

## Before every release

- [ ] All tests pass: `npm test`
- [ ] No secrets in committed files (check `.dev.vars.example` only)
- [ ] `wrangler.toml` environments are correct (staging ≠ production)
- [ ] Version bumped in `src/index.ts` (`McpServer({ version: "0.X.0" })`)

## Staging deploy

```bash
npm run deploy:staging
```

- [ ] Staging URL responds: `curl https://learn-mcp-step-18-staging.stockroom-imran.workers.dev/mcp`
- [ ] Run cross-client test plan against staging (TEST_PLAN.md)
- [ ] Check Workers Logs for unexpected errors
- [ ] Tenant isolation: confirm one company can't see another's data

## Production deploy

```bash
npm run deploy:production
```

- [ ] Run at least steps 2–4 of TEST_PLAN.md against production
- [ ] Check Workers Metrics for error rate spike
- [ ] Check Workers Logs for new error patterns

## Rollback procedure

If a release breaks production:

1. Find the previous version ID in the Cloudflare dashboard:
   - Workers & Pages → `learn-mcp-step-18-production` → Deployments
2. Click the previous deployment → **Roll back**
3. Verify rollback: check `/mcp` responds and test `list_my_companies`
4. Investigate in Workers Logs before re-deploying

Alternatively from the CLI:
```bash
# List recent deployments
npx wrangler deployments list --env production

# Roll back to a specific version
npx wrangler rollback <VERSION_ID> --env production
```

## Secret rotation

| Secret | Rotation steps |
|--------|---------------|
| `NEON_URL` | Rotate in Neon console → update Hyperdrive → `wrangler secret put NEON_URL --env production` → redeploy |
| `HMAC_SECRET` | Generate new value → `wrangler secret put HMAC_SECRET --env production` → redeploy. In-flight elicitation tokens will fail — users restart confirmations. |

## What to watch after each release

- **Error rate** (Workers Metrics): should stay < 1%
- **CPU time p99** (Workers Metrics): should stay < 50ms
- **Tool call audit log** (Workers Logs): look for `"result":"error"` entries
- **Queue lag** (Cloudflare Queues dashboard): `order-events` consumer should stay < 10s behind
