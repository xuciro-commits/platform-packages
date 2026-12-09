# Changelog

## 0.2.4 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.2.3 - 2026-12-08

- Embed inline `view.lines` on expense claims, onboardings, and separations; remove child task tables from top-level sidebar navigation; refine Chinese sidebar labels.
## 0.2.2

- Add hierarchical `department` organization tree (`isgroup` parent guard, headcount quota, and live assigned-employee rollup) bridged to `enterprise.element` units.
- Add `shifttype` schedules and `attendance` daily attendance workflow with duplicate-date prevention, active-employee and approved-leave guards, team-scoped visibility, cancellation, and `attendance_summary` native report.
- Add `onboarding` + `onboardingtask` and `separation` + `separationtask` multi-step employee lifecycle checklists, plus `headcount_by_department` and `leave_summary` native reports.

## 0.2.1

- Maintain employee profiles linked to `enterprise.element`, leave allowances with live used/pending/available balances, manager-approved leave requests, and finance-settled expense claims.
