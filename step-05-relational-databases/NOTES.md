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

## Reflection

**What I learned**: Third Normal Form means every non-key column depends on the whole key and nothing but the key. In practice that means: store a customer's city once in the `customers` table, not on every order row. The one exception is `unit_price_at_sale` in `order_items` � that deliberately breaks normalization to preserve the price at the time of sale, because the product's current price is not the right answer for a historical order.

**What was hard**: Connecting from a Cloudflare Worker to Neon. The standard Postgres TCP driver does not work in Workers by default � you need `nodejs_compat` in `wrangler.toml` and the `postgres` package (not `pg`). Getting the first successful query took longer than the schema design itself.

**What I will learn next**: Row-level security and Hyperdrive � the two things that make Neon production-ready inside a multi-tenant MCP server.
