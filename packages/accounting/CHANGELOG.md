# Changelog

## 0.2.2

- Keep unfinished ERP source coverage in the research contract, not in the finance sidebar. Only existing journal, ledger, book, account, period and posting-rule entries are exposed.
- Add a native getting-started note with links to the real accounting workflow. Dependent demo records are deferred until the pinned host initializes reference data before demo records.

## 0.2.1

- Remove the duplicate dashboard placeholder. Journal metrics remain available on the accounting dashboard, and the general ledger and trial balance are backed by posted ledger entries.

## 0.2.0

- Upgraded `accounting.journalline` to an immutable `ledger: true` fact table with `closedBeforeRecord` bound to `accounting.book/DEFAULT`, signed `net` measure, and `trial_balance` / `account_summary` period summary reports with cell-to-fact-to-document drilldown.
- Implemented `gl.post/1` provider on `accounting.journal` with `inFlight` read-only projection (`accounting.journal.inflight`) and customer-editable `accounting.postingrule` records (`PURCHASE_RECEIPT`, `SALES_COGS`, `SALES_REVENUE`, `INVENTORY_GAIN`, `INVENTORY_LOSS`, `PRODUCTION_ISSUE`, `PRODUCTION_RECEIPT`).
- Added live subledger inventory vs. GL inventory account reconciliation on `accounting.book` with itemized undelivered voucher drilldown and polymorphic `sourceid` links.
- Added `accounting.period.closeperiod` enforcing 3 explicit guards (no draft journals in period, zero subledger reconciliation difference / zero in-flight vouchers, balanced trial balance) and advancing both `accounting.book/DEFAULT.closedbefore` and optional `stock.close/1#close`.

## 0.1.0

- Initial chart of accounts and journal draft candidate.
