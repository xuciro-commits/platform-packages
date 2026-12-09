# Changelog

## 0.1.6 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.1.5 - 2026-12-08

- Embed inline `view.lines` on depreciation schedules, capitalizations, and maintenance teams; remove duplicate Setup alias pages and child line tables from `Settings`; refine Chinese sidebar group labels.
## 0.1.4

- Add marketplace `assets/cover.avif` and promote package listing stage to `preview` on Platform `v0.3.4`.

## 0.1.3

- Connect `Settings` (`Accounts Settings`) to `/accounting/accounting.settings` via `shared` cross-package link, completing 18/18 `assets-navigation-contract.json` entries with zero app-to-app `requires`.

## 0.1.2

- Switch `assets-navigation-contract.json` to `navigationMode: implemented-only` and remove 12 placeholder pages while preserving the full 18-link source coverage ledger.
- Add multi-period `erp_depreciation_schedule` + `depreciationline` entries, `erp_asset_capitalization` + `capitalizationline`, `erp_asset_value_adjustment`, `erp_asset_maintenance_team` + `maintenanceteammember`, `erp_asset_maintenance_log`, and `erp_asset_repair`.
- Add four native asset reports (`erp_fixed_asset_register`, `erp_asset_depreciation_ledger`, `erp_asset_depreciations_and_balances`, `erp_asset_activity`).

## 0.1.1

- Add ERPNext Assets sidebar navigation contract and explicit read-only placeholders alongside existing asset checkout and maintenance workflows.

## 0.1.0

- Initial asset register, checkout/checkin movements, and maintenance work orders.
