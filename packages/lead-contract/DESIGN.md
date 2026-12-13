# lead-contract 设计

一句话定位：让官网咨询、活动报名等公开获客入口无需直接依赖具体 CRM 包，即可经受控契约查重转入销售漏斗并回写溯源单号。

## 契约边界

- 动作 `lead.intake/1#ingest`：接收已落盘的咨询单快照（`name`、`email`、`phone`、`company`、`role`、`message`、`source`、`pageslug`、`reference`），要求 `name`、`email` 与 `reference` 必填，保证每次跨包投递均可幂等对账。
- 可选延迟绑定：上游应用（如 `portal`）通过 `contracts.optional: [lead.intake/1]` 声明可选能力；未安装或未绑定 CRM 实现时，门户应用照常独立安装与收集咨询，绑定后一键转入销售线索并回写下游对象类型与记录编号。
- 一致性自检：内置 `ingests` 契约测试用例（使用 `.example` 保留域名样例数据），在 `pkg check` 与绑定审阅时验证载荷契约。

## 许可

原创设计（`relation: original`），Apache-2.0。
