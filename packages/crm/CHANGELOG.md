## 0.4.2

- Align `crm.product` and `crm.dealline` with shared `item-master` (`item.master` and `uom.unit` snapshots) and add the `crm.item` shared master-data view while keeping existing standalone products upgrade-safe (`UNK-W1-001`).
- Promote package listing stage to `preview` on Platform `v0.3.4`.

## 0.4.1

- Add `crm.erp_crm_settings` and `crm.erp_sms_settings` gateway and pipeline policy profiles, completing 33/33 `crm-navigation-contract.json` entries.

## 0.4.0

- Implement `erp_communication`, `erp_email_group`, `erp_email_campaign`, `erp_sms_center`, and `erp_sms_log` decoupled via `messaging-contract` (`message.send/1`).

## 0.3.9

- Link shared customer group, sales person, warranty claim, and maintenance pages to their authoritative packages (`sales` and `helpdesk`).

# Changelog

## 0.3.8

- Switch `crm-navigation-contract.json` to `navigationMode: implemented-only` and remove 25 placeholder pages so menus present only live CRM workflows, aliases, and reports while preserving the full 33-link source coverage ledger.
- Add upstream-anchored `erp_campaign` + `campaignschedule` multi-step outreach waves with lead/deal attribution, `erp_appointment` scheduling and outcome capture, `erp_contract` + `contractterm` signatory and fulfilment checklists, and `erp_prospect` account incubation.
- Add nine native CRM and sales-funnel reports (`erp_sales_analytics`, `erp_lead_details`, `erp_sales_pipeline_analytics`, `erp_opportunity_summary_by_sales_stage`, `erp_sales_funnel`, `erp_prospects_engaged_but_not_converted`, `erp_first_response_time_for_opportunity`, `erp_campaign_efficiency`, `erp_lead_owner_efficiency`).

## 0.3.7

- Add ERPNext CRM sidebar navigation contract and explicit read-only placeholders alongside existing CRM pipeline objects.

## 0.3.6

- Previous CRM pipeline release baseline.
