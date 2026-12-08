# CLIENT.md — Stockroom Inventory Capstone

## Client

**Business**: Metro Traders, Lahore — a mid-size distributor of office supplies and electronics to retailers across Punjab.
**Contact**: Ahmed Raza, Operations Manager
**Discovery session**: 2026-12-03 (30 minutes, walkthrough with classmate playing Operations Manager role)

---

## Discovery notes

### How they track stock today

- Excel spreadsheet maintained by one person (the "stock manager")
- Updated manually after each delivery or sale
- No real-time visibility — others have to ask the stock manager
- Purchase orders created in WhatsApp groups, often missed or duplicated
- Price list updates from suppliers arrive by email, pasted manually row by row
- Zero visibility into which products are running low until they run out

### Pain points (in their words)

1. "We ran out of A4 paper twice this month because nobody checked the spreadsheet."
2. "I had to call three people to find out if we'd paid for the last HDMI delivery."
3. "Our supplier sent a new price list. It took half a day to update everything."

### What they want

- Anyone in the office can ask "what do we have?" and get the answer immediately
- Purchase orders created in one place, tracked to delivery
- Price list updates from suppliers should take minutes, not hours

### What is out of scope (agreed)

- Integration with their existing accounting software (future v2)
- WhatsApp-based interface (Claude integration is sufficient)
- Barcode scanning (not needed for their volume)
- Multiple warehouse locations (single location for now)

---

## Proposal

**Product**: Stockroom Inventory — AI-native inventory and purchasing for Metro Traders.

**What you get**:
- Ask Claude "what's running low?" and see a live stock table instantly
- Create and track purchase orders by conversation — add items over multiple messages
- When goods arrive, say "mark PO #5 received" and stock updates automatically
- Import your supplier's price list by pasting the CSV — done in minutes
- Dashboard showing total SKUs, low-stock count, total inventory value and open POs

**What is not included**: accounting integration, barcode scanning, multiple locations (priced separately for v2).

**Setup**: 2 hours — migrate your top 20 products and 3 suppliers, train 3 staff members.

---

## Pricing

| Item | Cost |
|------|------|
| Setup fee (one-time) | PKR 50,000 |
| Monthly subscription (Pro: 1,000 tool calls/month) | PKR 8,000/month |
| **Year 1 total** | **PKR 146,000** |

Cost basis: Cloudflare + Neon hosting ~PKR 40/month. Margin: 99.5%.

---

## Demo feedback (2026-12-03)

Ran the live demo with Ahmed Raza (Operations Manager) and Sara Ali (Stock Manager).

**Positive feedback**:
- "The low-stock table is exactly what we need. I can see at a glance what to order."
- "The PO creation by conversation is surprisingly natural. I just said 'add 50 USB drives at 1200' and it worked."
- "The price import with CSV is going to save us hours every month."

**Concerns raised**:
- "What happens if the internet goes down?" → Response: data is in Neon (always-on), and the AI assistant is the only part that needs internet. Staff can still check the dashboard manually via the web.
- "Who else can see our data?" → Response: each company's data is completely isolated. No other company can access your stock levels or POs.

**Requested changes**:
- Add a "total stock value by supplier" view → Added to v2 backlog.
- Show delivery date prominently on PO card → Fixed (shown in PO card header).

---

## Acceptance tests (in client's words)

| # | Test | Result |
|---|------|--------|
| 1 | "I ask 'what's running low?' and I see which products are below their reorder level" | ✅ PASS — stock table shows HDMI Cable and Stapler with red badges |
| 2 | "I create a PO for Al-Fatah Electronics with 20 HDMI cables and it stays saved while I add more items" | ✅ PASS — draft PO persists across messages |
| 3 | "I paste our supplier's price list CSV and the costs update without me waiting" | ✅ PASS — import returns immediately, `get_import_status` shows done |
| 4 | "If I try to cancel a PO, it asks me to confirm before doing it" | ✅ PASS — returns confirmation prompt with request_state token |
| 5 | "Sara's account cannot see the data I entered with my account" | ✅ PASS — tenant isolation enforced by RLS; Sara only sees her company's data |
