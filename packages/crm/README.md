# CRM

CRM manages leads with SLA response tracking, stage-based opportunity pipelines (`deal` and `dealline`) where every open deal carries a dated next step, customer accounts and contacts, marketing campaigns with multi-step outreach schedules, customer appointments, contracts with fulfilment checklists, prospect incubation, and nine native pipeline, funnel, win/loss, and efficiency reports.

## First use

1. Assign explicit `salesrep` or `salesmanager` roles to workspace members and review **Sales Stage**, **Lead Source**, **Territory**, and **Lost Reason** dictionaries under **Setup** and **Settings**.
2. Launch a **Campaign** with outreach schedule waves, capture incoming **Leads** (or incubate target companies in **Prospect**), log **Appointments** and follow-up **Activities**, and convert qualified leads into **Opportunities** (`deal`).
3. Move opportunities across pipeline stages, record product lines or win/loss reasons, execute **Contracts** with deliverable checklists, and review **Sales Funnel**, **Sales Pipeline Analytics**, **Campaign Efficiency**, and **Lead Owner Efficiency** under **Reports**.

`crm.product` optionally links to shared `item.master` (`item-master` + `uom`) so deal lines carry canonical item and base-unit identity into downstream Sales quotations while keeping standalone legacy catalog items upgrade-safe.
