# Architecture — Step 19: Generative UI Dashboard

## Overview

Extends step 18 with a KPI dashboard widget and the MCP Apps generative UI pattern. Widget HTML is compiled at build time (esbuild + React), registered as `ui://` MCP resources, and served with live data injected into `window.__MCP_DATA__`.

## Request flow

```
MCP client → POST /mcp
  → resolveTenant() → D1 → TenantContext
  → buildMcpServer()
    → server.resource("kpi-dashboard", "ui://kpi-dashboard", ...)   ← registered here
    → server.resource("orders-table", "ui://orders-table", ...)
    → server.resource("sales-chart", "ui://sales-chart", ...)
    → server.resource("order-form", "ui://order-form", ...)
  → tool call: get_kpi_dashboard
    → Neon query → data
    → returns: content[resource uri=ui://kpi-dashboard text=<html+data>]
              + _meta.ui.resourceUri = "ui://kpi-dashboard"
  ← client reads _meta, fetches ui:// resource, renders HTML
```

## External services

| Service | Binding | Purpose |
|---------|---------|---------|
| Cloudflare D1 | `DB` | Auth database |
| Neon (via Hyperdrive) | `HYPERDRIVE` | Multi-tenant sales data |
| Workers AI | `AI` | Semantic search embeddings |
| Durable Object | `USER_STATE` | Per-user draft state and rate limiting |
| Queue (producer) | `ORDER_IMPORTS` | Bulk CSV import |
| Queue (producer) | `ORDER_EVENTS` | Domain events |
| Cloudflare Workflow | `SALES_REPORT` | Async report workflow |

Secrets: `NEON_URL`, `HMAC_SECRET`.

## Widget pipeline

```
src/widgets/KpiCard.tsx  (React component)
  → build-widgets.mjs (esbuild, ESM bundle)
  → src/widgets.ts (exports kpiCardHtml, ordersTableHtml, salesChartHtml, orderFormHtml)
  → imported in src/index.ts
```

Each widget is a self-contained HTML page. Data is injected at render time:
```typescript
html.replace("</head>", `<script>window.__MCP_DATA__ = ${JSON.stringify(data)};</script></head>`)
```

## Generative UI pattern (MCP Apps)

1. `server.resource(name, uri, metadata, handler)` — registers `ui://` URI with the MCP server so clients can fetch the template HTML
2. Tool result includes both:
   - `content[{type:"resource", resource:{uri, mimeType, text: htmlWithInjectedData}}]` — the rendered widget inline
   - `_meta: { ui: { resourceUri: "ui://..." } }` — signals the client to trigger UI rendering

## Tenant isolation

Same as step 17: `forTenant()` + PostgreSQL RLS + `org_id` checks on all writes.

## Skills over MCP

`/skills/list` and `/skills/get` serve two skills:
- `monthly-sales-review` — public, cached, guides the model through a full sales review
- `company-playbook` — private per-company, versioned on update, contains sales targets and product terms
