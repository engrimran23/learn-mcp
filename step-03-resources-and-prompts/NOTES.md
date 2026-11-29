# Step 03: Resources and Prompts

## Live MCP URL

https://learn-mcp-step-03.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-03-resources-and-prompts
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

## The Three MCP Primitives

| Primitive | Who controls it | Features in this step |
|-----------|----------------|----------------------|
| Tools | The AI model | list_notes, get_note, create_note, delete_note |
| Resources | The app or user | note://list, note://{id} |
| Prompts | The user | summarize_notes |

## Tool, Resource or Prompt?

- `list_notes` → **Tool** — model decides when to fetch notes
- `get_note` → **Tool** — model decides when to fetch a specific note
- `create_note` → **Tool** — model performs an action
- `delete_note` → **Tool** — model performs a destructive action
- `note://list` → **Resource** — user attaches all notes to a conversation
- `note://{id}` → **Resource** — user attaches one specific note to a conversation
- `summarize_notes` → **Prompt** — user picks this template to start a summary task

## Why prompts are rarely used today

MCP prompts are still in the spec but rarely used because:
- Few clients show them in a discoverable way
- Skills served over MCP (step 10) do the same job better
- Skills load when the model needs them, work across all clients, and don't require the user to find them in a menu

## Connections

- Connected to claude.ai as a custom connector ✅
- Connected to ChatGPT as a custom MCP server ✅
