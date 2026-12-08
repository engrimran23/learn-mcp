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

## Reflection

**What I learned**: MCP servers are just HTTP endpoints that speak a JSON-RPC protocol � the same `fetch` handler you use for any Cloudflare Worker can serve MCP. The key insight is that tools are just named functions with a JSON schema: the model reads the schema and decides when to call them, so a well-named tool with a clear description is more important than any clever routing.

**What was hard**: Understanding the streaming transport. `WebStandardStreamableHTTPServerTransport` handles both single-response and SSE streaming in one handler, but it was not obvious that you must call `server.connect(transport)` before `transport.handleRequest(request)` � reversing the order produces a silent failure.

**What I will learn next**: How to store state across requests (Workers KV), because a tool that only lives in memory is wiped between requests when Cloudflare scales to multiple instances.
