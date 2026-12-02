# Accounting dependent demo seed — blocked on Platform v0.3.3

On clean origin/main f4c4d79 the pinned pkg check with stock-contract, gl-contract and accounting 0.2.1 passes all 24 accounting steps. With the attached demo seed copied into packages/accounting/seed.yaml and the lock refreshed, install appears successful but the same try fails at step 2: Field currency: value is withheld. The compiled blueprint lists demo records before the data batches that create DEFAULT and the chart of accounts. In the exact Platform v0.3.3 source (09b0977ace01ce064ca62b3cb3507719ed5101f3), ontology.FillSeed iterates the supplied order and returns on a refused demo create; the data batches are processed later. This establishes the ordering defect; tracked as IB-ERP-0010.

Reproduce in a disposable copy using scripts/install-pkg.sh and the pinned binary:
1. Copy accounting-dependent-demo.seed.yaml to packages/accounting/seed.yaml.
2. Run pkg lock packages/accounting.
3. Run pkg check packages/stock-contract packages/gl-contract packages/accounting.
4. Require both reference data and the three demo rows to exist, and all 24 business steps to pass. Also verify clear-demo removes only those three rows, keeps reference rows, and upgrade never silently re-adds cleared demo records.

Do not ship the failing fixture or work around it by duplicating reference data or inserting posted ledger facts. Current 0.2.2 candidate retains stage test.
