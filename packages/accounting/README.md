# Accounting

General ledger, configurable `gl.post/1` posting rules, party/cost-center/cash-flow subledger balances, bank statement auto-reconciliation, tax allocation, budget controls, financial statements (Trial Balance, Profit and Loss, Balance Sheet, Cash Flow), and three-guard period close.

## First-use setup & demo data

1. Reference data (`data/`) installs the `DEFAULT` book and standard chart of accounts automatically before `seed.yaml` runs on Platform `v0.3.4+` (`IB-ERP-0010` resolved).
2. `seed.yaml` ships a fictional draft journal (`demo-accounting-journal-1`) with balanced debit/credit lines so new workspaces can inspect account mapping immediately; `clear-demo` archives the draft rows while keeping the chart of accounts intact.
3. Open **Getting started** under **Additional operations** for period setup, `gl.post/1` binding, and closing guards. Source navigation coverage is tracked in `docs/erpnext/accounts-navigation-contract.json`.
