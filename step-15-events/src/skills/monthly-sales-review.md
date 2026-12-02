# Monthly Sales Review

Follow these steps to prepare a complete monthly sales review for the signed-in company.

## 1. Gather the data

Call these tools in order:
- `get_sales_summary` with `group_by: "month"` — get revenue by month (last 24 months)
- `get_sales_summary` with `group_by: "product"` — get top products by revenue
- `get_sales_summary` with `group_by: "customer"` — get top customers by revenue
- `list_orders` — get recent orders (default limit)

## 2. Show the visuals

After each `get_sales_summary` call, the chart widget will render automatically.
After `list_orders`, the orders table widget will render automatically.
Do not describe the data in text before showing the widget — let the widget speak first.

## 3. Write the narrative summary

After all widgets are shown, write a short summary (3–5 sentences) covering:
- Total revenue this month vs last month (up or down, by how much)
- Top product and top customer
- Any month with zero orders (a gap worth investigating)
- One concrete recommendation (e.g. "consider a follow-up with [customer]" or "restock [product]")

## 4. Check company targets

If `get_company_settings` returns a `sales_threshold`, compare this month's revenue to it.
If revenue is below the threshold, say so plainly: "Revenue this month (X) is below your target (Y)."
If above, acknowledge it: "Revenue this month (X) exceeds your target (Y)."

## Rules

- Never invent data. If a tool returns no rows, say "no data for this period".
- Cite the tool and time period for every number you state.
- Keep the narrative under 150 words.
