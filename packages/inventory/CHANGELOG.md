# Changelog

## 0.5.0 - 2026-12-12

- 消化 Stage 12–13 物理量纲、复式质量守恒账本与二维空间数字孪生原语（`minPlatformVersion: "0.6.0"`）：
  - 新增同域有理数包装称重单位表 `inventory.packunit` 与物理质量复式守恒账本 `inventory.zoneledger`，支持跨包装单位（如 `50000 g` 与 `5 box10kg`）精确有理数守恒过账与 `reverseBy` 原子成组冲销。
  - 新增仓库空间分区 `inventory.zone`、二维平面图月台指派 `inventory.dockvisit`（`view.layout: "plan"`）、时态标签换绑 `inventory.tagbinding`（`SubjectBinding`）、内部空间遥测环连接 `telemetryring` 与位姿围栏观测决策 `dockpose`。

## 0.4.0

- 仓库字段全面统一引用共享仓库主数据（`item.warehouse`）并限定实体存储仓，预留可用量聚合统一切换至库存核算账簿集合。

## 0.3.9 - 2026-12-09

- Batch and serial registration select active physical items only; the reference filter replaces the former duplicate selection guard.

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.3.7

- Add cleanable `seed.yaml` demo warehouse hierarchy, lot batch, and draft cycle count without polluting immutable stock ledger facts.
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.3.8 - 2026-12-08

- Embed master-detail inline `view.lines` across pick lists, packing slips, landed cost vouchers, and serial/batch bundles; group valuation layers and stockbooks under `Ledger & Valuation`; eliminate `Additional operations`.

## 0.3.6

- Add `inventory.stock_settings`, `inventory.variant_settings`, `inventory.delivery_settings`, and `inventory.stock_reposting_settings`, clearing all source and supplemental settings entries (27/27 + 6/6) in `stock-navigation-contract.json`.

## 0.3.5

- Implement `inventory_dimension` custom stock dimension registry.

# Changelog

## 0.3.4

- Add `pick_list` + `pickline`, `packing_slip` + `packingline`, `landed_cost` + `landedcostline`, and `serial_batch_bundle` + `bundleline` warehouse execution records and actions.
- Add three native reports (`stock_projected_qty`, `stock_ageing`, `stock_analytics`) and remove seven placeholder pages.

## 0.3.3

- 增加采购收货、销售交付和质量检验的实际跳转入口，库存台账、期间余额和预留可用量使用现有库存数据。

## 0.3.2

- Added `inventory.stockbook` (`stock.close/1`) with `closedBeforeRecord` on `inventory.movement` and optional `gl.post/1` voucher emission on stock count adjustments.

## 0.3.1

- Implement `stock.reserve/1` on `inventory.reservation` with `onhand - reserved` availability guard and exact shortage messaging.
- Add polymorphic `refType: sourcetype` provenance on `inventory.movement` and `inventory.reservation`.

## 0.3.0

- 流水与库存余额新增计价金额度量及实时单位成本；支持移动加权平均与先进先出批次层消耗、已消耗层冲正拦截及来源穿透。

## 0.2.0

- 库存流水 `inventory.movement` 升级为宿主原生 `ledger: true` 账本，维护 `item × warehouse` 实时余额投影，实现系统冲正与期间汇总报表，并提供 `stock.post/1` 契约。

## 0.1.5

- 初始候选切片。
