# Sales

Sales manages customers, price lists, quotations, sales orders, delivery notes, and sales invoices. Keep a customer quotation in draft while entering item quantities and prices, issue it when ready, and convert a valid quotation into a draft sales order in one transaction. Order confirmation reserves stock across package authorities when Inventory is bound, delivery posting records outbound valuation and gross profit, and invoice posting tracks open receivables and general-ledger revenue vouchers.

## First use

1. Assign explicit `reader`, `rep` or `manager` roles to workspace members.
2. Maintain **Customer Group**, **Territory**, **Sales Person**, and **Price List** schedules as a manager, then create and activate **Customer** profiles linked to shared `party.organization` records.
3. Draft a **Quotation** with item lines, issue it, and run **Create sales order from quotation** (`makeorder`) — or create a **Sales Order** directly and click **Confirm order** to reserve stock when `stock.reserve/1` is bound.
4. Post a **Delivery Note** to fulfill open order quantities and record outbound cost of goods sold (`stock.post/1`), then post a **Sales Invoice** (`gl.post/1`) and inspect **Sales Analytics**, **Gross Profit**, **Sales Register**, and **Accounts Receivable** reports.

Automatic price-rule evaluation, prospect quotations, and point-of-sale terminals remain outside this package scope.
