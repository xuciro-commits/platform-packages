# Accounting

Accounting maintains hierarchical charts of accounts, balanced general ledger vouchers (`journal` and immutable `journalline` ledger entries), customer-editable `gl.post/1` posting rules, payment entries, bank accounts and statement clearances, tax and payment-terms templates, fiscal years, currency exchange rates, cost centers, and expense budgets. Accounting periods enforce zero draft journals, zero inventory subledger reconciliation variance (`stock.balance/1`), and zero trial-balance difference before advancing the close watermark.

## First use

1. Assign explicit `reader`, `clerk` or `manager` roles to workspace members.
2. Review **Chart of Accounts**, **Posting Rules** (including `PURCHASE_RECEIPT`, `PURCHASE_INVOICE`, `SALES_COGS`, and `SALES_REVENUE`), **Bank Account**, and **Mode of Payment** under **Setup** and **Banking**.
3. Enter manual balanced vouchers in **Journal Entry** or post customer receipts and supplier disbursements in **Payment Entry**, then reconcile bank statements in **Bank Clearance**.
4. Configure **Fiscal Year**, **Chart of Cost Centers**, and **Budget** targets, inspect **General Ledger**, **Trial Balance**, **Profit and Loss**, **Balance Sheet**, and **Budget Variance**, and close completed months in **Accounting Periods**.
