# Accounting dependent demo seed — resolved on Platform v0.3.4 (IB-ERP-0010)

Historical reproduction on Platform `v0.3.3` (`09b0977ace01ce064ca62b3cb3507719ed5101f3`): `ontology.FillSeed` executed `seed.yaml` demo records before `data/*.yaml` reference batches finished, causing dependent demo rows referencing `DEFAULT` and seeded chart-of-accounts entries to fail with `Field currency: value is withheld` (`IB-ERP-0010`).

Resolution verified on Platform `v0.3.4` (`84531f7777116d67b0d7307904706050900250bb`, fix landed in `1071c97c30cb6df17253c8add7778c1440d39bdc`):
1. `ontology.FillSeed` now completes all `data/*.yaml` continuation batches (`data-install:`) before creating `seed.yaml` demo rows and running `then` steps.
2. `accounting-dependent-demo.seed.yaml` is now shipped as `packages/accounting/seed.yaml` in `accounting@0.3.2` (`stage: preview`), passing all accounting `try.yaml` and cross-package GL/cashflow E2E suites.
3. `platform.package.clear-demo` archives only the three fictional draft rows while preserving reference accounts, and package upgrades (`install = false`) never re-add cleared demo rows.
