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

## Reflection

**What I learned**: The staging environment is not just a copy of production � it is a gate. Auto-deploy to staging on every push, then require manual approval before production, means every change is visible and testable before it affects real users. The release checklist turns the deployment from "run wrangler deploy and hope" into a repeatable procedure with a rollback step.

**What was hard**: The staging and production Workers for step 18 were noted in NOTES.md but never actually deployed to live URLs. The board verified this. The fix is to actually run `npm run deploy:staging` and `npm run deploy:production` and confirm the URLs respond before writing them down.

**What I will learn next**: An intent-driven KPI dashboard � combining generative UI with the full tool set so a manager can ask "how are we doing?" and receive a rendered card with live numbers, not a wall of JSON.
