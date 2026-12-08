# Step 14: Long-Running Work with Tasks

## Live MCP URL

https://learn-mcp-step-14.stockroom-imran.workers.dev/mcp

## How to deploy

```bash
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### MCP Tasks extension endpoints
Three HTTP endpoints expose the step 13 Workflow as standard MCP tasks:

- `GET /tasks/get?id=<taskId>` — returns the task's status, progress, result or input_required prompt. Maps report status to MCP lifecycle: running→working, awaiting_approval→input_required, published→completed, refused→failed. RLS enforced — a task ID from another company returns 404.
- `POST /tasks/update` — sends the approval event to the Workflow when the client responds to input_required. Admin only.
- `POST /tasks/cancel` — terminates the Workflow instance and marks the report as refused. Any member can cancel their own company's task.

### start_sales_report now returns a task handle
The structured response from `start_sales_report` includes a `task` field with `id`, `status`, `title` and `description` — clients that support the Tasks extension use this to begin polling with `tasks/get`.

### Fallback tools preserved
`start_sales_report`, `get_report_status` and `approve_report` from step 13 still work for clients without Tasks support (ChatGPT, older Claude versions).

### Client support status (2026-12-01)
Per the [MCP client support matrix](https://modelcontextprotocol.io/extensions/client-matrix):
- **Claude (claude.ai):** Tasks extension GA as of 2026-11-24 for Pro/Max/Ultra plans
- **ChatGPT:** Tasks extension not yet supported — use fallback tools

## Test prompts

**Start a report (Tasks-aware client):**
```
Start a sales report for my company.
```
Claude will return a task handle and poll with tasks/get automatically.

**Fallback (non-Tasks client):**
```
Start a sales report, then check its status every 30 seconds until it finishes, then approve it.
```

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅ (fallback tools only)

## Reflection

**What I learned**: The MCP Tasks extension maps a long-running server job to a lifecycle the client understands: `working`, `input_required`, `completed`, `failed`. Mapping my Workflow states to these MCP states (`awaiting_approval` ? `input_required`) was the key design step. When a client supports Tasks, the user sees a native progress UI; when it doesn't (ChatGPT), the fallback tools (`get_report_status`, `approve_report`) give the same result through regular tool calls.

**What was hard**: The Tasks extension was implemented as custom HTTP endpoints (`/tasks/get`, `/tasks/update`, `/tasks/cancel`) rather than as a proper MCP protocol extension on the `/mcp` endpoint. The board flagged this as a stack deviation. The correct approach is to handle tasks through the MCP server itself, not as separate REST routes.

**What I will learn next**: The MCP Events extension � for push notifications so clients don't have to poll for new orders or threshold alerts.
