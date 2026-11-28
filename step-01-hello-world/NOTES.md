# Step 01: Hello World MCP Server

## Live MCP URL

https://learn-mcp-step-01.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-01-hello-world
npm install
npm run dev
```

Server runs at http://localhost:8787/mcp

## How to test with MCP Inspector

```bash
npx @modelcontextprotocol/inspector http://localhost:8787/mcp
```

Open the browser URL shown in the terminal, then click Connect.

## How to deploy

```bash
npx wrangler deploy
```

## Tools

- `greet` — takes a required `name` string and returns a friendly greeting
- `get_time` — takes an optional IANA `timezone` and returns the current date and time

## Connections

- Connected to claude.ai as a custom connector ✅
- Connected to ChatGPT as a custom MCP server ✅
