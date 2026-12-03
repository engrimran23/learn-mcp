# Step 18 — Deploy and Test

**Live MCP URL:** https://learn-mcp-step-18.stockroom-imran.workers.dev/mcp

## What was built

### Environments (`wrangler.toml`)

Three environments configured:
- **dev** (default): `learn-mcp-step-18` — local development and manual testing
- **staging**: `learn-mcp-step-18-staging` — auto-deployed on every push to main
- **production**: `learn-mcp-step-18-production` — requires manual approval in GitHub

Each environment has its own Worker name, Workflow name (`sales-report-18-{env}`), and can have its own secrets (`NEON_URL`, `HMAC_SECRET`) set independently via `wrangler secret put --env <env>`.

Deploy commands:
```bash
npm run deploy            # dev
npm run deploy:staging    # staging
npm run deploy:production # production
```

### CI/CD (`.github/workflows/ci.yml`)

Three-stage pipeline:
1. **Tests** — runs 19 Vitest security/isolation tests on every push and PR
2. **Deploy → Staging** — auto-deploys to staging after tests pass (main branch only)
3. **Deploy → Production** — requires manual approval in GitHub Environments UI

### Cross-client test plan (`TEST_PLAN.md`)

10-section checklist covering authentication, company tools, orders, analytics, semantic search, draft orders, security controls, events, background jobs, and rate limiting. Includes client-specific notes for Claude vs ChatGPT behavior differences.

### Release checklist (`RELEASE_CHECKLIST.md`)

Step-by-step release procedure: pre-release checks, staging deploy, production deploy, rollback procedure (dashboard and CLI), secret rotation, and post-release monitoring targets.

## Environments

| Environment | URL | Deploy |
|-------------|-----|--------|
| dev | https://learn-mcp-step-18.stockroom-imran.workers.dev/mcp | `npm run deploy` |
| staging | https://learn-mcp-step-18-staging.stockroom-imran.workers.dev/mcp | Auto on push to main |
| production | https://learn-mcp-step-18-production.stockroom-imran.workers.dev/mcp | Manual approval |

## Project defence

_Link to be added after recording._
