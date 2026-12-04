# Inventory

Hierarchical warehouses, append-only stock movement ledger (`stock.post/1`, `stock.balance/1`, `stock.close/1`) with moving-average and FIFO valuation layers, stock reservations (`stock.reserve/1`), cycle counts, pick lists, packing slips, landed cost vouchers, serial/batch bundles, and custom inventory dimensions.

Ships cleanable fictional demo data in `seed.yaml` (warehouse hierarchy, lot batch, and draft cycle count) without writing immutable ledger movements so `clear-demo` removes demo rows cleanly.
