# Step 12: Background Work with Queues

## Live MCP URL

https://learn-mcp-step-12.stockroom-imran.workers.dev/mcp

## How to deploy

```bash
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### Cloudflare Queues
- `order-imports` queue — producer + consumer bound to the Worker
- `order-imports-dlq` — dead-letter queue for messages that exhaust retries
- Consumer config: batch size 50, timeout 10s, 3 retries, DLQ on failure

### New tool: bulk_import_orders
- Accepts CSV text with header: `customer_email,order_date,product_id,quantity`
- Max 1000 rows per import
- Validates header and row count immediately, then returns an import ID right away
- Splits rows into batches of 50 and sends each batch to `order-imports` as a message wrapped in the tenant envelope (orgId + userId)
- Answers in under a second regardless of import size

### New tool: get_import_status
- Returns rows done, rows failed, error reasons (up to 20), and whether the import is finished
- RLS enforced — a user can only see imports belonging to their company

### Queue consumer (queue() handler)
- Processes each batch message from `order-imports`
- **Authority at run-time**: re-checks that the user who started the import is still an active member of that company before writing any rows. If removed, marks the import as `refused` and stops processing.
- **Idempotent writes**: detects if an exact order (same customer, date, product, quantity) was already inserted for this import, skips duplicates so retries are safe
- **Per-row validation**: missing fields, bad date format, non-existent customer or product — each row error is recorded with its row number and reason
- **Error classification**: row validation errors → ack (don't retry); transient DB errors → retry

### New Neon tables
- `imports` — tracks each bulk import: status, total/done/failed row counts, timestamps. RLS enforced.
- `import_row_errors` — per-row error reasons linked to import ID and row number

### File upload note
In this step CSV travels as text inside the tool call (limited to what fits in model context). Once MCP's File Uploads extension is supported by Claude, `bulk_import_orders` would change to: return a pre-signed R2 upload URL (keyed `org:<orgId>:import:<importId>`) → client uploads directly → Worker reads from R2 and enqueues batches. This keeps large files out of the model context entirely.

## Test CSV

```csv
customer_email,order_date,product_id,quantity
ali@karachifoods.com,2026-12-01,1,2
sara@lahoretraders.com,2026-12-02,2,3
bad-email,2026-12-03,1,1
ahmed@islamabadcorp.com,not-a-date,3,5
ali@karachifoods.com,2026-12-04,99,1
```

## Test prompts

```
Import these orders:
customer_email,order_date,product_id,quantity
ali@karachifoods.com,2026-12-01,1,2
sara@lahoretraders.com,2026-12-02,2,3
bad-email,2026-12-03,1,1
ahmed@islamabadcorp.com,2026-12-04,3,5
```

Then: `Check the status of import <import_id>`

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅

## Reflection

**What I learned**: Queues decouple slow work from tool calls. A tool call must respond in under 30 seconds; a 500-row CSV import at ~10ms per row takes 5 seconds per batch. By splitting the CSV into batches, enqueuing them, and returning an import ID immediately, the tool is fast and the actual work happens in the background. The dead-letter queue catches batches that fail all 3 retries � without it, failures are silently lost.

**What was hard**: Idempotent writes. The queue consumer may retry a batch if it crashes partway through. Without the deduplication check (`ON CONFLICT DO NOTHING` on the unique order key), a crash halfway through a 50-row batch would double-insert the rows that already succeeded. Getting the idempotency key right (customer + date + product + quantity + importId) was the core design challenge.

**What I will learn next**: Cloudflare Workflows � for jobs that need to survive a Worker restart, support approval steps, and resume from exactly where they stopped.
