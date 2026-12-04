# Item master

Shared master-data package (`surface: master-data`) providing canonical item, product, material, and service identity (`item.master`), base unit binding (`uom.unit`), hierarchical item categories with valuation policy (`item.category`), brands (`item.brand`), and variant attributes (`item.attribute`, `item.option`, `item.assignment`).

## Demo & shared identity

Ships cleanable fictional catalog items (`seed.yaml`, with zero safety stock so MRP runs stay deterministic) and links seamlessly with `crm.product.material` (`UNK-W1-001`) while keeping historical standalone CRM products upgrade-safe. See `DESIGN.md`.
