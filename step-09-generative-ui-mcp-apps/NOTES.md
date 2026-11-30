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
