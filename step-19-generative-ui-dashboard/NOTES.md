# Step 19 — Generative UI: Intent-Driven Sales Dashboard

**Live MCP URL:** https://learn-mcp-step-19.stockroom-imran.workers.dev/mcp

## What was built

### New widget: KPI Dashboard card (`kpiCardHtml`)

A four-metric dashboard card showing: Total Revenue, Total Orders, Top Product, Top Customer. Supports three time periods: all_time, this_month, last_month. Pure HTML/CSS/JS — no React needed for this static display.

### New tool: `get_kpi_dashboard`

Returns the KPI card widget filled with live Neon data. Maps to the most common management intent: "how are we doing?" / "show me a summary" / "dashboard overview".

## Intent → Widget mapping (10 examples)

| Intent | Tool | Widget |
|--------|------|--------|
| "How are we doing this month?" | get_kpi_dashboard (this_month) | KPI card |
| "Show me a sales dashboard" | get_kpi_dashboard (all_time) | KPI card |
| "Show me all my orders" | list_orders | Orders table |
| "Revenue by month" / "Sales trends" | get_sales_summary (month) | Bar chart |
| "What are our top products?" | get_sales_summary (product) | Bar chart |
| "Who are our best customers?" | get_sales_summary (customer) | Bar chart |
| "I want to place a new order" | show_order_form | Order form |
| "Show me recent events" | list_recent_events | Text (no extension) |
| "Start a sales report" | start_sales_report | Task handle |
| "Find a product for office work" | find_products | Ranked list |

## Widget library

| Widget | URI | Intent |
|--------|-----|--------|
| KPI card | ui://kpi-dashboard | Overview / "how are we doing?" |
| Orders table | ui://orders-table | Browse / filter orders |
| Bar chart | ui://sales-chart | Revenue by month / product / customer |
| Order form | ui://order-form | Create a new order interactively |

## Retrospective: where generative UI helps vs. fixed UI

### Where it works well
- **Exploratory queries**: "Show me something interesting about sales" — the model picks the chart type and period without the user knowing what options exist
- **Multi-step analysis**: "Compare last month to this month" — model calls get_kpi_dashboard twice with different periods and narrates the difference
- **Natural language filters**: "Orders from Karachi this week" maps to list_orders with correct parameters without the user knowing the filter names
- **Role-aware responses**: An admin asking "how are we doing?" gets KPIs; a member asking the same might get list_orders — the model infers from role

### Where fixed UI is better
- **Frequent, repetitive actions**: Creating orders every day — a fixed form is faster than prompting the model each time
- **Complex multi-field forms**: The order form widget works, but a native app form with validation, autocomplete and keyboard shortcuts is faster
- **Time-critical workflows**: Report approval needs a clear confirmation button, not a conversational back-and-forth
- **Non-technical users**: Generative UI requires understanding that you can ask anything; fixed dashboards have clear affordances

### Key design decisions
1. **Approved-parts approach**: The model chooses which widget to show, but all widgets are pre-built and pre-approved — no model-generated HTML
2. **Data over instructions**: `security_note` in event results prevents the model from treating data as instructions
3. **Small, focused widgets**: Each widget does one thing well and is easy to describe to the model
