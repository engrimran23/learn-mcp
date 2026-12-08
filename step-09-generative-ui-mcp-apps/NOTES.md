# Step 09: Generative UI with MCP Apps

## Live MCP URL

https://learn-mcp-step-09.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-09-generative-ui-mcp-apps
npm install
node build-widgets.mjs   # builds React widgets into src/widgets.ts
npm run dev
```

## How to deploy

```bash
node build-widgets.mjs
node migrate.mjs
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## What was added in this step

### Widget build pipeline
- esbuild bundles 3 React widgets into self-contained HTML files
- React loaded from CDN (unpkg) to keep bundle sizes tiny (~3KB each)
- `build-widgets.mjs` builds all widgets and writes `src/widgets.ts` with HTML strings
- Widgets receive data via `window.__MCP_DATA__` injected server-side

### Widgets
- **OrdersTable** — renders orders as a sortable table with pagination info
- **SalesChart** — bar chart of revenue grouped by month, product or customer
- **OrderForm** — form to create an order, posts tool call via `window.parent.postMessage`

### MCP resource integration
- Each tool returns `{ type: "resource", resource: { uri: "ui://...", mimeType: "text/html", text: ... } }` alongside the text result
- Server injects `window.__MCP_DATA__` into the HTML before returning it
- HTTP fallback routes: `/ui/orders-table`, `/ui/sales-chart`, `/ui/order-form`

### Tool-to-widget mapping
- `list_orders` → OrdersTable widget
- `get_sales_summary` → SalesChart widget
- `show_order_form` → OrderForm widget (new tool)

### Portability
- Uses standard MCP resource content — no Claude-specific or ChatGPT-specific APIs
- Works in both Claude and ChatGPT

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅

## Reflection

**What I learned**: Returning HTML inside a tool result is not the same as rendering it as an MCP App. The correct pattern for a rendered widget requires `@modelcontextprotocol/ext-apps`: register a `ui://` resource URI, then set `_meta.ui.resourceUri` on the tool result so the client knows to render that resource in-frame. Returning HTML as an embedded resource without this link means the client sees raw HTML text � no client draws it. This was flagged by the board as a gap.

**What was hard**: The esbuild pipeline for React widgets. React must be loaded from CDN (not bundled) because Workers have a 1 MB compressed size limit, and bundling React alone exceeds that for multiple widgets. Getting `external: ['react', 'react-dom']` and the CDN shim right took iteration.

**What I will learn next**: Skills over MCP � serving workflow instructions as a resource the client fetches and approves, so the model follows a company's sales process without that process being baked into tool descriptions.
