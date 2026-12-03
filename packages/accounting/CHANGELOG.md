# Changelog

## 0.2.2

- Switch `accounts-navigation-contract.json` to `navigationMode: implemented-only` and remove placeholder pages so menus present only live operational and reporting routes while preserving the full source coverage ledger.
- Seed `ACC-2201` (Accounts Payable), `ACC-2222` (Input Tax Receivable), and `PURCHASE_INVOICE` automated `gl.post/1` rule.
- Add `payment_entry`, `bank_account`, `bank_clearance`, `mode_of_payment`, `payment_terms_template`, `sales_tax_template`, `purchase_tax_template`, `fiscal_year`, `currency_exchange`, `chart_of_cost_centers`, `budget`, and three native reports (`profit_and_loss`, `balance_sheet`, `budget_variance`).

## 0.2.1

- Implement `gl.post/1` (`post` and `reverse`) on `accounting.journal` with customer-editable `postingrule` mappings, subledger-to-GL `stock.balance/1` reconciliation, undelivered voucher drilldown, period close guards, and `trial_balance` native report.

## 0.1.0

- Initial chart of accounts, draft journal, and monthly period slice.
