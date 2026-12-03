# Manufacturing

Manufacturing manages multi-level bills of materials, workstations, operations, multi-step routings, MRP backward scheduling, shop-floor work orders, job cards, equipment downtime logs, and external subcontracting orders and receipts. Work-order material issues and finished-goods completions optionally value WIP and inventory movements via `stock.post/1` and `gl.post/1`, while MRP consumes demand and open supply across `plan-contract/1`.

## First use

1. Assign explicit `reader`, `operator`, `planner` or `manager` roles to workspace members.
2. Configure **Workstation**, **Operation**, and **Routing** steps in **Setup**, and activate multi-level **BOM** structures for manufactured items.
3. Run **Production Plan** (`mrprun`) to explode net material requirements and backward-schedule **Planned Work Orders** and **Material Requirements Planning Report** purchase suggestions.
4. Release a **Work Order**, track operation execution in **Job Card** and **Downtime Entry**, issue materials and complete finished goods (or dispatch materials and post receipts on **Subcontracting Order** / **Subcontracting Receipt**), and review **Production Analytics**, **Work Order Summary**, **Job Card Summary**, and **Production Planning Report**.
