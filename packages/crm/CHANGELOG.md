# Changelog

## 0.5.0 - 2026-12-12

- 闭环 `lead.intake/1` 官网留资协议（`minPlatformVersion: "0.6.0"`）：引入 `lead-contract@^0.1.0` 与 `uom@^0.1.6`，新增官网留资接入对象 `crm.inboundinquiry` 实现 `lead.intake/1#ingest`，与 `portal` 官网咨询表单联通并在落库同时自动创建跟进销售线索 `crm.lead`。

## 0.4.6 - 2026-12-09

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.4.2

- Align `crm.product` and `crm.dealline` with shared `item-master` (`item.master` and `uom.unit` snapshots) and add the `crm.item` shared master-data view while keeping existing standalone products upgrade-safe (`UNK-W1-001`).
- Promote package listing stage to `preview` on Platform `v0.3.4`.

## 0.4.5 - 2026-12-08

- Align cross-package shared customer group link to canonical `sales.customergroup` object page.

## 0.4.1

- Add `crm.erp_crm_settings` and `crm.erp_sms_settings` gateway and pipeline policy profiles, completing 33/33 `crm-navigation-contract.json` entries.

## 0.4.0

- Implement `erp_communication`, `erp_email_group`, `erp_email_campaign`, `erp_sms_center`, and `erp_sms_log` decoupled via `messaging-contract` (`message.send/1`).

## 0.3.9

- Link shared customer group, sales person, warranty claim, and maintenance pages to their authoritative packages (`sales` and `helpdesk`).

# Changelog

## 0.4.4 - 2026-12-08

- Streamline CRM sidebar hierarchy and menu labels: remove duplicate Setup alias pages (`crm.erp_contact`, `crm.erp_sales_stage`, `crm.erp_lead_source`) and inline-only child detail line tables (`crm.campaignschedule`, `crm.contractterm`, `crm.email_group_member`) from primary sidebar navigation, and tighten Chinese menu titles into concise 2–4 character enterprise domain nouns.

## 0.4.3 - 2026-12-08

- Replace legacy Western sample rows in `seed.yaml` with full-coverage Chinese domestic B2B market demo data (100% CNY currency, Chinese provinces/districts, and realistic manufacturing, new-energy, industrial-control, and medtech scenarios spanning all 24 CRM business and policy objects).
- Add built-in China domestic sales territories (`china`, `cneast`, `cnsouth`, `cnnorth`, `cncentral`, `cnsouthwest`) and domestic acquisition channels (`wechat`, `tender`).
- Deduplicate all 29 CRM object icons across the Heroicon allowlist, streamline sidebar group structure and Chinese group titles, enrich all 5 custom list-detail pages with full multi-column bindings, and grant `salesmanager` archive access on CRM/SMS policy profiles for clean `clear-demo` teardown.

## 0.3.8

- Switch `crm-navigation-contract.json` to `navigationMode: implemented-only` and remove 25 placeholder pages so menus present only live CRM workflows, aliases, and reports while preserving the full 33-link source coverage ledger.
- Add upstream-anchored `erp_campaign` + `campaignschedule` multi-step outreach waves with lead/deal attribution, `erp_appointment` scheduling and outcome capture, `erp_contract` + `contractterm` signatory and fulfilment checklists, and `erp_prospect` account incubation.
- Add nine native CRM and sales-funnel reports (`erp_sales_analytics`, `erp_lead_details`, `erp_sales_pipeline_analytics`, `erp_opportunity_summary_by_sales_stage`, `erp_sales_funnel`, `erp_prospects_engaged_but_not_converted`, `erp_first_response_time_for_opportunity`, `erp_campaign_efficiency`, `erp_lead_owner_efficiency`).

## 0.3.7

- Add ERPNext CRM sidebar navigation contract and explicit read-only placeholders alongside existing CRM pipeline objects.

## 0.3.6

- Previous CRM pipeline release baseline.
