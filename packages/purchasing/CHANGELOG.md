# Changelog

## 0.3.0

- 采购入库单及入库明细行仓库字段升级为共享仓库主数据引用（`item.warehouse`）；采购订单、入库单与采购发票明细行锁定基本单位只读，新增按物料动态过滤的计价单位（`item.uom`）与自动换算系数。

## 0.2.12 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.2.10

- Add cleanable `seed.yaml` demo supplier and draft multi-line purchase requisition.
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.2.11 - 2026-12-08

- Embed master-detail inline `view.lines` across all 7 purchasing parent documents (including RFQ lines), eliminate `Additional operations` and duplicate `Reports` group, and refine Chinese sidebar labels.

## 0.2.9

- Add `purchasing.buying_settings` policy profile governing PO/receipt prerequisites, price consistency, and over-receipt tolerance, completing 21/21 `buying-navigation-contract.json` entries while preserving frozen probe guards.

## 0.2.8

- Emit supplier organization counterparty code and input tax total on `gl.post/1` purchase invoice vouchers, and map workspace home to application dashboard.

# Changelog

## 0.2.7

- Add `purchase_invoice` and `invoiceline` linked to approved orders and posted receipts with input tax calculation, live `openpayable` tracking, and optional `gl.post/1` voucher emission and reversal.
- Add currency-scoped buying `price_list` and `supplierprice` schedules, `supplier_scorecard` evaluations with derived standing, and five native reports (`purchase_analytics`, `order_analysis`, `purchase_register`, `accounts_payable`, `payable_summary`).

## 0.2.6

- Inactive item counts on purchase orders and their approval checks use the current item status.
- Lists the working quote comparison snapshots under Reports and removes the old comparison placeholder.

## 0.2.5

- Purchase orders and order lines no longer grant the standard edit: lines change only through `revise`, which keeps the source, allocation and draft guards; approved orders stay locked.

## 0.2.4

- Provided `supply.order/1#orders` on `purchasing.orderline` (tracking open unreceived approved quantities) and `supply.requisition/1#submit` on `purchasing.requisition` with source provenance.

## 0.2.3

- Connected `purchasing.receipt` optionally to `gl.post/1` (`PURCHASE_RECEIPT`) with closed-period refusal feedback.

## 0.2.2

- Align `stock-contract` dependency to `^0.1.2`.

## 0.2.1

- 采购收货过账向库存契约传递明细行入库金额。

## 0.2.0

- 新增多行单据 `purchasing.receipt` / `purchasing.receiptline` 与打印配置，经可选契约 `stock.post/1` 向库存过账与冲正；未安装或停用库存时独立记录采购事实。

## 0.1.0

- 初始候选切片。
