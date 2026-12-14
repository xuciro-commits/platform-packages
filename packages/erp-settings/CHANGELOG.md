# Changelog

## 0.2.5 - 2026-12-14

- 包边界收敛：向下依赖 `corporate@^0.1.0` 与 `geo@^0.1.3`，为分支机构（`erpsettings.branch`）挂载平台组织单元（`enterprise.element`）、法人主体（`corporate.entity`）与行政区划（`geo.division`）引用，并为全局默认参数（`erpsettings.global_defaults`）关联默认法人主体与国家地区主数据。

## 0.2.4 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.2.1

- Add cleanable `seed.yaml` demo global defaults, branch, holiday calendar, and authorization rule, and update package documentation.
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.2.3 - 2026-12-08

- Embed inline `view.lines` on holiday lists and code lists, remove top-level `holiday_entry` child table (`Additional operations`), and refine Chinese sidebar group labels.

## 0.2.0

- Add `branch`, `holiday_list` + `holiday_entry`, `authorization_rule`, `code_list` + `common_code`, `pos`, `subscription`, `currency_exchange`, and `appointment_booking` objects with `try.yaml` behavioral coverage.
- Wire 11 cross-package `shared` policy links across `accounting`, `sales`, `purchasing`, `inventory`, `manufacturing`, `projects`, `crm`, and `helpdesk`, completing 45/45 `setup-navigation-contract.json` entries.

## 0.1.1

- Implement `global_defaults`, link shared Company, Department, Designation, and Call Log pages, mark Platform runtime boundaries, and switch to `implemented-only` navigation.

# Changelog

## 0.2.2 - 2026-12-04

- Promote package listing stage from `test` to `preview` in `package.yaml` and `catalog.json`.

## 0.1.0

- Source navigation skeleton, read-only placeholders.
