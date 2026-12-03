# Purchasing

Purchasing manages supplier qualification, buying price lists, requisitions, supplier quotations and comparison snapshots, purchase orders, receipts, purchase invoices, and supplier scorecards. Receipts post inbound stock and inventory vouchers when `stock.post/1` and `gl.post/1` are bound, open order and requisition quantities participate in MRP via `plan-contract/1`, and purchase invoices track supplier payables and input taxes.

## First use

1. Assign explicit `reader`, `buyer` or `manager` roles to workspace members.
2. Maintain **Supplier Group** and **Price List** schedules as a manager, then create and qualify **Supplier** profiles extending shared `party.organization` records.
3. Submit and approve a **Material Request** (`requisition`), invite suppliers via **Request for Quotation**, record **Supplier Quotation** responses, and generate a sourced **Purchase Order** (`makeorder`) or create and approve a manual purchase order.
4. Post a **Purchase Receipt** to record inbound stock (`stock.post/1`), post a **Purchase Invoice** to track input tax and open payables, evaluate suppliers in **Supplier Scorecard**, and review **Purchase Analytics**, **Purchase Order Analysis**, **Purchase Register**, and **Accounts Payable** reports.
