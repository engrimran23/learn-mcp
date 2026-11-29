# Step 02: Designing Good Tools

## Live MCP URL

https://learn-mcp-step-02.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-02-tool-design
npm install
npm run dev
```

Server runs at http://localhost:8787/mcp

## How to test with MCP Inspector

```bash
npx @modelcontextprotocol/inspector http://localhost:8787/mcp
```

## How to deploy

```bash
npx wrangler deploy
```

## Tools

- `list_notes` — lists all saved notes (readOnlyHint)
- `get_note` — gets a single note by ID (readOnlyHint)
- `create_note` — saves a new note with an ID and text
- `delete_note` — permanently deletes a note by ID (destructiveHint)

## Storage

Notes are stored in Cloudflare Workers KV (binding: NOTES).
KV is used instead of memory because Cloudflare may run many copies
of the Worker — memory would be lost between requests.

## Connections

- Connected to claude.ai as a custom connector ✅
- Connected to ChatGPT as a custom MCP server ✅
