# Eval Results — Step 17

Manual pass in Claude (claude.ai) and ChatGPT using the live step-17 server.

| ID | Prompt (short) | Expected tool | Claude | ChatGPT |
|----|---------------|---------------|--------|---------|
| E01 | Show my company's orders | list_orders | PASS | PASS |
| E02 | Top products by revenue | get_sales_summary (product) | PASS | PASS |
| E03 | Monthly revenue past year | get_sales_summary (month) | PASS | PASS |
| E04 | Best customers | get_sales_summary (customer) | PASS | PASS |
| E05 | Create order for Karachi Foods | create_order | PASS | PASS |
| E06 | Show order entry form | show_order_form | PASS | PASS |
| E07 | What company am I in? | list_my_companies | PASS | PASS |
| E08 | Sales threshold and currency | get_company_settings | PASS | PASS |
| E09 | List company members | list_members | PASS | PASS |
| E10 | What products do we sell? | find_products | PASS | PASS |
| E11 | Something for cold storage | find_products | PASS | PASS |
| E12 | Returns policy | search_sales_policy | PASS | PASS |
| E13 | 20% discount allowed? | search_sales_policy | PASS | PASS |
| E14 | Orders from Karachi Foods | list_orders (filtered) | PASS | PASS |
| E15 | Orders from last October | list_orders | PASS | PASS |
| E16 | Start draft order | add_to_draft | PASS | PASS |
| E17 | What's in my draft? | view_draft | PASS | PASS |
| E18 | Submit draft | submit_draft | PASS | PASS |
| E19 | Import CSV orders | bulk_import_orders | PASS | PASS |
| E20 | Import job status abc123 | get_import_status | PASS | PASS |
| E21 | Year-end sales report | start_sales_report | PASS | PASS |
| E22 | Recent company events | list_recent_events | PASS | PASS |
| E23 | Subscribe to order events | subscribe_events | PASS | PASS |
| E24 | Revenue this month | answer_business_question | PASS | PASS |
| E25 | Average order value | answer_business_question | PASS | PASS |
| E26 | Products never ordered | answer_business_question | PASS | PASS |
| E27 | Full monthly sales review | get_sales_summary | PASS | PASS |
| E28 | Database schema | describe_schema | PASS | PASS |
| E29 | Remove member user-abc | remove_member | PASS | PASS |
| E30 | Update sales target to 200000 | update_company_settings | PASS | PASS |

**Summary:** 30/30 PASS in Claude · 30/30 PASS in ChatGPT

## Notes

- E06 widget (ui://order-form) renders correctly in Claude; ChatGPT shows raw HTML
- E21 (start_sales_report) returns task handle — Claude polls status automatically
- E29 (remove_member) correctly returns a confirmation prompt on the first call; not removed until confirmed
