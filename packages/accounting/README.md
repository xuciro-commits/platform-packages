# Accounting

Accounting maintains hierarchical charts of accounts, balanced general ledger vouchers (`journal` and immutable `journalline` ledger entries with party, cost-center, and cash-flow dimensions), customer-editable `gl.post/1` posting rules, payment entries, bank accounts and automated statement reconciliation (`banking` and `bank_allocation`), tax and withholding schedules, fiscal years, currency exchange rates, cost-center allocations, monthly distributions, expense budgets, and company accounting policies (`settings`). Accounting periods enforce zero draft journals, zero inventory subledger reconciliation variance (`stock.balance/1`), and zero trial-balance difference before advancing the close watermark.

## First use

1. Assign explicit `reader`, `clerk` or `manager` roles to workspace members.
2. Review **Chart of Accounts**, **Accounting Periods**, **Posting Rules** (including `PURCHASE_RECEIPT`, `PURCHASE_INVOICE`, `SALES_COGS`, and `SALES_REVENUE`), **Bank Account**, and **Mode of Payment** under **Setup** and **Banking**.
3. In a test workspace, open **Journal Entry** to create a fictional balanced draft and its **Entry Lines** (do not post fictional training vouchers in a production workspace), or post customer receipts and supplier disbursements in **Payment Entry** and reconcile bank statements in **Banking** / **Bank Clearance**.
4. Configure **Fiscal Year**, **Chart of Cost Centers**, and **Budget** targets, inspect **General Ledger**, **Trial Balance**, **Profit and Loss**, **Balance Sheet**, **Cash Flow**, and **Budget Variance**, and close completed months in **Accounting Periods**.

Reference data is separate from demo data. Automatic dependent demo installation remains tracked under `IB-ERP-0010` (`docs/erpnext/probes/accounting-dependent-demo.md`). Source navigation coverage is maintained in `docs/erpnext/accounts-navigation-contract.json`.
