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

## Reflection

**What I learned**: Tool annotations (`readOnlyHint`, `destructiveHint`) are not enforced by the protocol � they are hints that the client uses to show confirmation dialogs or to group tools in its UI. Writing the right annotations is part of designing a good tool, not just labelling it after the fact. I also learned that Workers KV is the right choice over `Map` or module-level variables because every Cloudflare Worker request may run on a different machine.

**What was hard**: Deciding what belongs in a tool name vs its description. The name should be a verb-noun pair the model can pattern-match on (`create_note`, `delete_note`); the description should tell the model *when* to call it, not *how* it works internally.

**What I will learn next**: Resources and prompts � the other two MCP primitives � and how they differ from tools in terms of who initiates the call.
