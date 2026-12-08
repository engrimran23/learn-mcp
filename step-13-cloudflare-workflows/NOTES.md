# Step 13: Durable Jobs with Cloudflare Workflows

## Live MCP URL

https://learn-mcp-step-13.stockroom-imran.workers.dev/mcp

## How to deploy

```bash
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### SalesReportWorkflow
A durable Workflow class with 4 named steps:
1. **read-sales-data** — queries a year of orders from Neon (grouped by month/product/customer)
2. **compute-summaries** — calculates totals, top product, top customer, revenue by month
3. **save-report** — writes results to Neon, sets status to `awaiting_approval`
4. **publish-report** — waits up to 24h for the approval event; re-checks authority before publishing

Each step's result is saved by the Workflows engine — a crash or redeploy resumes from the last finished step.

### New tools
- `start_sales_report` — creates a report record in Neon, starts a Workflow instance, returns `report_id` immediately
- `get_report_status` — returns current step, totals, and full report when done. RLS enforced.
- `approve_report` — admin only; sends the approval event to the Workflow via `instance.sendEvent()`

### Authority at run time
Before publishing, the Workflow re-checks:
- Approver is still an active admin of the company
- Report starter is still a member of the company
If either check fails, the report is marked `refused` with a reason instead of being published.

### Approval timeout
If no approval arrives within 24 hours, `step.waitForEvent` returns null and the report is marked `refused` with "Approval timed out after 24 hours".

### New Neon table: reports
- Columns: id, org_id, user_id, status, current_step, total_revenue, top_product, top_customer, summary (JSONB), approved_by, error, created_at, finished_at
- RLS enforced — users can only see their company's reports

## Test prompts

```
Start a sales report for my company.
```
Then: `Check the status of report <report_id>`
Then (when status is awaiting_approval): `Approve report <report_id>`
Then: `Check the status again`

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅

## Reflection

**What I learned**: Workflows save each step's result durably � if the Worker restarts or is redeployed while a report is running, the Workflow resumes from the last finished step, not from the beginning. `step.waitForEvent` is the right pattern for human-in-the-loop approval: the Workflow suspends until the event arrives or the timeout fires, without holding a Worker instance open.

**What was hard**: The authority re-check inside the Workflow. The user who started the report and the admin who approves it are both re-checked at publish time, not at start time. This means a user removed between starting and approving causes a `refused` result, not a silent success. Getting the timing of these checks right (publish step, not create step) required thinking about what "authority at run time" means in a durable job.

**What I will learn next**: The MCP Tasks extension � so clients that support it can display a progress bar and input prompt for the approval step, instead of requiring the user to remember to check the report status manually.
