# Changelog

## 0.4.1 - 2026-12-14

- 包边界收敛：向下引入企业主体主数据包（`corporate@^0.1.0`），为财务核算公司（`accounting.company`）、总账账簿（`accounting.book`）与银行账户（`accounting.bank_account`）建立指向权威法人主体（`corporate.entity`）的跨层引用。

## 0.4.0 - 2026-12-12

- 消化 Stage 12 复式守恒账本与成组红冲原语（`minPlatformVersion: "0.6.0"`）：将收付款单过账 `payment_entry.post` 升级为内核级 `post.legs` + `conserve: ["net"]` 借贷复式守恒写入，并将总账凭证红冲 `journal.voidvoucher` 与收付款红冲 `payment_entry.voidpayment` 升级为 `post.reverseBy` 成组原子红冲，彻底移除逐行指针枚举循环。

## 0.3.4 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态，并补齐内置账簿、科目、成本中心与过账规则中文翻译。

## 0.3.3 - 2026-12-08

- Embed master-detail inline `view.lines` across all 8 voucher, banking, tax, budget, and report template parent objects; eliminate `Additional operations` and duplicate `Reports` group; refine Chinese sidebar group labels.
## 0.3.2

- Ship dependent draft journal demo data in `seed.yaml` on Platform `v0.3.4` (`IB-ERP-0010` resolved) and update onboarding documentation.
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.3.1

- Add `accounting.settings` policy profile covering book lock date, credit limit policy, stale exchange rate threshold, and auto-reconciliation, completing 39/39 `accounts-navigation-contract.json` entries.
- Add native `getting-started` onboarding guide note under **Additional operations** and document first-use setup boundaries (`IB-ERP-0010`).

## 0.3.0

- Add counterparty, cost center, and cash flow activity dimensions across `journalline`, `journal`, `entryline`, and `payment_entry`, unlocking native Cash Flow, Trial Balance for Party, Accounts Receivable, Accounts Payable, Profitability Analysis, and Multi-Book Consolidated statements.
- Add `banking` statement transactions and `bank_allocation` multi-payment matching rules for automated bank reconciliation.
- Add `account_category`, `financial_report_template`, `item_tax_template`, `tax_rule`, `tax_withholding_category`, `cost_center_allocation` (100% guard), `monthly_distribution` (100% guard), hierarchical `company`, and `accounting_dimension`.
- Support input VAT debit side (`taxside: debit`) on `postingrule`.

## 0.2.2

- Switch `accounts-navigation-contract.json` to `navigationMode: implemented-only` and remove placeholder pages so menus present only live operational and reporting routes while preserving the full source coverage ledger.
- Seed `ACC-2201` (Accounts Payable), `ACC-2222` (Input Tax Receivable), and `PURCHASE_INVOICE` automated `gl.post/1` rule.
- Add `payment_entry`, `bank_account`, `bank_clearance`, `mode_of_payment`, `payment_terms_template`, `sales_tax_template`, `purchase_tax_template`, `fiscal_year`, `currency_exchange`, `chart_of_cost_centers`, `budget`, and three native reports (`profit_and_loss`, `balance_sheet`, `budget_variance`).

## 0.2.1

- Implement `gl.post/1` (`post` and `reverse`) on `accounting.journal` with customer-editable `postingrule` mappings, subledger-to-GL `stock.balance/1` reconciliation, undelivered voucher drilldown, period close guards, and `trial_balance` native report.

## 0.1.0

- Initial chart of accounts, draft journal, and monthly period slice.
