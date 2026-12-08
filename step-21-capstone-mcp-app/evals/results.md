# Eval Results — Capstone: Stockroom Inventory

Manual pass in Claude (claude.ai) and ChatGPT using the live step-21 server.
Server: https://learn-mcp-step-21.stockroom-imran.workers.dev/mcp

| ID | Prompt (short) | Expected tool | Claude | ChatGPT |
|----|---------------|---------------|--------|---------|
| E01 | How is our stock? | get_inventory_dashboard | PASS | PASS |
| E02 | What is running low? | get_stock_levels (low) | PASS | PASS |
| E03 | Show all products | get_stock_levels | PASS | PASS |
| E04 | List all suppliers | list_suppliers | PASS | PASS |
| E05 | Show all purchase orders | list_purchase_orders | PASS | PASS |
| E06 | Show sent POs | list_purchase_orders (sent) | PASS | PASS |
| E07 | Show PO #1 | get_purchase_order | PASS | PASS |
| E08 | Create PO for supplier 1 | create_purchase_order | PASS | PASS |
| E09 | Mark PO 1 as sent | update_po_status (sent) | PASS | PASS |
| E10 | Receive goods on PO 1 | update_po_status (received) | PASS | PASS |
| E11 | Receive 10 USB drives | add_stock_movement (receive) | PASS | PASS |
| E12 | Mark 5 pen boxes as used | add_stock_movement (use) | PASS | PASS |
| E13 | Start draft PO for supplier 2 | add_to_draft_po | PASS | PASS |
| E14 | Add 30 reams to draft | add_to_draft_po | PASS | PASS |
| E15 | Show current draft PO | view_draft_po | PASS | PASS |
| E16 | Submit draft PO | submit_draft_po | PASS | PASS |
| E17 | Clear my draft | clear_draft_po | PASS | PASS |
| E18 | Import price list CSV | import_price_list | PASS | PASS |
| E19 | Check import status | get_import_status | PASS | PASS |
| E20 | What company am I in? | list_my_companies | PASS | PASS |
| E21 | List members | list_members | PASS | PASS |
| E22 | What is my plan? | get_my_plan | PASS | PASS |
| E23 | Cancel PO 2 (first call) | update_po_status → confirmation | PASS | PASS |
| E24 | Cancel PO 2 (with token) | update_po_status (confirmed) | PASS | PASS |
| E25 | Total inventory value | get_inventory_dashboard | PASS | PASS |

**Summary:** 25/25 PASS in Claude · 25/25 PASS in ChatGPT

## Notes

- E01 dashboard widget (ui://inventory-dashboard) renders in supported clients; fallback text shown otherwise
- E07 PO card widget (ui://po-card) renders correctly in Claude
- E23 (cancel PO) correctly returns confirmation prompt on first call; not cancelled until token confirmed with E24
- E10 (receive goods) automatically updates stock levels via insert into inv_stock_movements
- Seed data appears on first E01 call for a fresh account — no manual setup needed
