# Accounting

Test-stage general ledger application. The installed navigation exposes existing accounting capabilities only; invoices, payment, tax and bank reconciliation remain research backlog, not usable features.

## First use

1. Review the default book, chart of accounts and open accounting periods.
2. Assign explicit reader, clerk or manager roles to the relevant members.
3. Review posting rules before enabling integration with other applications.
4. Open Journal vouchers and create a fictional draft in a test workspace. Confirm its posting date belongs to an open period, verify matching debit and credit, and post through the normal action only in a test workspace.
5. Inspect General ledger and the trial balance. The sample is not a real accounting transaction; do not post it in production.

Reference data is separate from demo data. Automatic dependent demo installation remains blocked; see docs/erpnext/probes/accounting-dependent-demo.seed.yaml. Source navigation coverage is retained in docs/erpnext/accounts-navigation-contract.json.
