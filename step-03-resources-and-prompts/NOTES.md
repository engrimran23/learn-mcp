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

## Reflection

**What I learned**: The three MCP primitives serve different actors. Tools are called by the model at its own discretion. Resources are attached by the user before the conversation starts � the model sees the content but the user chose to include it. Prompts are picked by the user to start a task with a pre-written template. Understanding who initiates each primitive changes how you design the server.

**What was hard**: Knowing when *not* to use a resource. It is tempting to expose everything as a resource because it feels cleaner, but most of the time the model needs to decide at runtime whether to fetch data � which means a tool, not a resource.

**What I will learn next**: OAuth 2.1 and multi-tenancy � because a server that anyone can call is only useful for demos. Real MCP servers need authentication so each user sees only their own data.
