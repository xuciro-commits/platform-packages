# Sales (`sales`)

## Opening Moment
A sales representative creates a Sales Order (directly or converted in one transaction from an issued Quotation), pastes item lines, and clicks **Confirm order**: available stock (`onhand - reserved`) is reserved line-by-line across package authorities; if another rep claims the last units first, the losing order stays in **Pending confirmation** with the exact shortage quantity on screen.

## Clean-Room Source Grounding
- Redesigned from ERPNext v16 Selling (`Customer`, `Customer Group`, `Territory`, `Sales Person`, `Price List`, `Item Price`, `Quotation`, `Sales Order`, `Delivery Note`, `Sales Invoice`) and Stock (`Stock Reservation Entry`) under Apache-2.0 without copying GPL-3.0 code.
- Preserves the frozen 22-entry ERPNext Selling navigation contract in `applications/sales.yaml` and `docs/erpnext/selling-navigation-contract.json`.

## Six Primitives Mapping
1. **States**: Customer (`pending`, `active`, `hold`), Price List (`active`, `inactive`), Sales Person (`active`, `inactive`), Quotation (`draft`, `issued`, `converted`, `cancelled`), Sales Order (`draft`, `confirming`, `confirmed`, ` cancelled`), Delivery Note (`draft`, `posted`, `reversed`), Sales Invoice (`draft`, `posted`, `paid`, `cancelled`).
2. **Dictionaries & Master Schedules**: `sales.customergroup`, `sales.territory`, `sales.sales_person` (cycle-guarded hierarchy with member & territory), `sales.price_list` + `sales.itemprice` (currency-scoped item price schedules), shared `party.organization`, `item.master`, `uom.unit`.
3. **Actions & Contracts**: `quotation.makeorder` -> atomic draft order + lines creation; `order.confirm` -> `stock.reserve/1#reserve` (`reply: reservereply`); `delivery.post` -> `stock.post/1#post` (`reply: postreply` creating `sales.costentry` with exact `4.5` valuation) + `stock.reserve/1#release`; `invoice.post` -> `gl.post/1#post`; optional degradation when `inventory` or `accounting` is unbound.
4. **Derived, Aggregates & Native Reports**: Order/Delivery/Invoice line totals, `orderline.deliveredqty` / `openqty` for downstream MRP (`demand.plan/1`), `delivery.totalcost` & `delivery.grossprofit` (`total - totalcost`), `invoice.openreceivable` (`posted` unpaid balance), and five native reports (`sales_analytics`, `sales_register`, `accounts_receivable`, `accounts_receivable_summary`, `gross_profit`).
5. **Roles**: `reader`, `rep`, `manager`, with `ask` confirmation on destructive `cancel`/`void` transitions and manager-only governance over price lists and sales person hierarchies.
6. **Provenance**: `sales.order` links upstream `quotation` and `salesperson` and lists downstream Delivery Notes, Stock Movements (`refType`), Sales Costs, and Sales Invoices.
