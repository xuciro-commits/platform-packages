# Sales

Customer onboarding, currency price lists and promotional pricing rules, sales quotations, sales orders with stock reservation (`stock.reserve/1`) and MRP demand exposure (`demand.plan/1`), delivery notes with COGS handoff (`stock.post/1`), sales invoices (`gl.post/1`), and retail POS shift closing.

Ships cleanable fictional demo data in `seed.yaml` (activated customer, price list, item price, and draft sales quotation) without emitting open MRP demand or posted ledger facts.
