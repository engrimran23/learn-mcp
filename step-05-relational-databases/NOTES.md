# Step 05: Relational Databases with Neon

## Live MCP URL

https://learn-mcp-step-05.stockroom-imran.workers.dev/mcp

## How to run locally

```bash
cd step-05-relational-databases
npm install
npm run dev
```

Add your Neon connection string to `.dev.vars`:
```
NEON_URL=postgresql://...
```

## How to deploy

```bash
npx wrangler secret put NEON_URL
npx wrangler deploy
```

## Database Schema (3NF)

| Table | Purpose |
|-------|---------|
| `customers` | One row per customer — name, email, city stored once |
| `categories` | Product categories stored once |
| `products` | Products with category FK and unit price |
| `orders` | One row per order — customer FK and date |
| `order_items` | Line items — product FK, quantity, price at time of sale |

## Why 3NF?
- Customer city stored once → no inconsistency across orders
- Product category stored once → rename instantly everywhere
- `unit_price_at_sale` kept in order_items on purpose → historical price preserved

## Tools

- `describe_schema` — explains the database design (readOnlyHint)
- `answer_business_question` — answers one of 10 named questions with fixed SQL (readOnlyHint)
- `compare_designs` — shows flat vs normalized design and why normalization matters (readOnlyHint)

## Business Questions Available

monthly_revenue, top_products, best_customers, revenue_by_category,
orders_per_customer, average_order_value, products_never_ordered,
revenue_by_city, top_products_this_month, total_sales_summary

## Connections

- Connected to claude.ai with OAuth sign-in ✅
- Connected to ChatGPT with OAuth sign-in ✅
