# Changelog

## 0.4.0

- 生产工单、工单组件、车间线边仓、委外加工及车间库存转移全部仓库字段统一升级为共享仓库主数据引用（`item.warehouse`）。

## 0.3.4 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.3.2

- Add cleanable `seed.yaml` demo workstation and draft bill of materials.
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.3.3 - 2026-12-08

- Embed master-detail inline `view.lines` across BOM, work order, routing, stock entry, subcontracting inward order, and BOM creator objects; eliminate `Additional operations` and duplicate `Reports` group.

## 0.3.1

- Add `manufacturing.settings` policy profile covering raw-material backflush basis, capacity planning horizon, operation buffer, and overproduction tolerance, completing 28/28 `manufacturing-navigation-contract.json` entries.

## 0.3.0

- Implement `stock_entry`, `subcontracting_inward_order` (with `inward_order_summary` report), `bom_creator`, `bom_update_tool`, `bom_comparison_tool`, and `plant_floor`.

# Changelog

## 0.2.2

- Add `workstation`, `operation`, `routing` + `routingstep`, `job_card`, and `downtime_entry` shop-floor execution models and state guards.
- Add `subcontracting_bom`, `subcontracting_order`, and `subcontracting_receipt` external processing workflow optionally connected to `stock.post/1`.
- Add six native reports (`production_analytics`, `work_order_summary`, `job_card_summary`, `production_planning_report`, `raw_materials_to_be_received`, `items_to_be_delivered`) and remove fourteen placeholder pages.

## 0.2.1

- Connect `plannedrequisition.confirm` to `supply.requisition/1#submit` and subtract open confirmed requisitions and purchase orders (`supply.order/1`) during MRP netting.

## 0.2.0

- Implement multi-level `bom` + `bomline`, production `workorder` + `workorderline` + `costentry` with optional `stock.post/1` and `gl.post/1` valuation, and idempotent `mrprun` backward scheduling.

## 0.1.0

- Initial navigation candidate.
