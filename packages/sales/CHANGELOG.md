# Changelog

## 0.4.0

- 销售报价单、销售订单、销售出库单与收银终端全部仓库字段统一升级为共享仓库主数据引用（`item.warehouse`）；交易明细行锁定基本单位只读，新增按当前行物料动态过滤的计价单位（`item.uom`）、自动换算系数与折合基本数量。

## 0.3.4 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.3.2

- Add cleanable `seed.yaml` demo customer, price list, item price, and draft quotation for first-open exploration.
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.3.3 - 2026-12-08

- Promote canonical `sales.order`, `sales.delivery`, `sales.invoice`, and `sales.customergroup` object pages with inline `view.lines` across all 8 sales & POS parent documents; eliminate duplicate pages and `Additional operations`.

## 0.3.1

- Add `sales.settings` policy profile governing SO/delivery prerequisites, analytics update cadence, and price override rules, completing 22/22 `selling-navigation-contract.json` entries.

## 0.3.0

- Implement `pricing_rule`, `pos_profile`, `pos` register shifts, and `pos_invoice` immediate checkout emitting `stock.post/1` and `gl.post/1`.

## 0.2.4

- Emit customer organization counterparty code on `gl.post/1` sales invoice vouchers and map workspace home to application dashboard.

## 0.2.3

- Use the existing sales dashboard and remove its duplicate placeholder.
- Draft and issue customer quotations with item prices, then convert an accepted quote into one draft sales order.
- Add `sales_person` hierarchy, `price_list` and `itemprice` schedules, `delivery.grossprofit` and `invoice.openreceivable` derived metrics, and five native reports (`sales_analytics`, `sales_register`, `accounts_receivable`, `accounts_receivable_summary`, `gross_profit`).

## 0.2.2

- Provided `demand.plan/1#demands` on `sales.orderline` exposing open confirmed customer demand quantities and due dates for MRP.

## 0.2.1

- Connected `sales.delivery` (`SALES_COGS`) and `sales.invoice` (`SALES_REVENUE`) optionally to `gl.post/1`.

## 0.2.0

- Implement `customer` (extending `party.organization`), `customergroup`, `territory`, `order` + `orderline`, `delivery` + `deliveryline`, `costentry`, and `invoice` + `invoiceline` with line paste, validation, and A4 print layouts.
- Wire `order.confirm` to `stock.reserve/1` with `reservereply` shortage feedback and `delivery.post` to `stock.post/1` + `stock.reserve/1#release` echoing `4.5` outbound cost into `sales.costentry`.
- Preserve full degradation when `inventory` is retired and full downstream provenance on `sales.order`.

## 0.1.0

- Initial navigation candidate for ERPNext Selling.
