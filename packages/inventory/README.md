# Inventory

Inventory tracks stock ledger movements, moving-average and FIFO valuation layers, stock reservations, warehouse hierarchies, material demands, stock counts, pick lists, packing slips, landed cost allocations, and batch/serial registers and bundles. It implements `stock-contract/1` (`stock.post/1`, `stock.reserve/1`, `stock.balance/1`, `stock.close/1`) and optionally emits variance adjustment vouchers via `gl.post/1`.

## First use

1. Assign explicit `reader` or `keeper` roles to workspace members.
2. Create **Warehouse** storage sites and configure **Item** valuation categories (`moving_average` or `fifo`) in the shared `item-master` directory.
3. Record inbound, outbound or adjustment facts in **Stock Entry** (`movement`), reserve stock via `stock.reserve/1` or **Reservations**, and reconcile physical counts in **Stock Reconciliation** (`count`).
4. Organize warehouse execution with **Pick List**, **Packing Slip**, **Landed Cost Voucher**, and **Serial and Batch Bundle**, and review **Stock Balance**, **Stock Analytics**, **Stock Ageing**, and **Stock Projected Qty** reports.
