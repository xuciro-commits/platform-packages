# Xirang Packages · 息壤产品包

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

[息壤（Xirang）](https://github.com/xuciro-commits/platform) 的官方产品包库。
行业应用（CRM、酒店、供热、制造……）不写进平台代码，而是做成这里的声明式产品包：对象、动作、页面、流程与角色。
租户从平台的市场安装、升级、卸载它们；包里没有可执行代码，安装也不授予任何数据或动作权限。

*The official package library for Xirang. Each package is declarative (objects, actions, pages, flows, roles) and is installed from the marketplace.*

## 包矩阵（25 个正式包）

包分应用、主数据、能力、扩展四种（[包的种类](docs/package-types.md)），再按行业、业务领域与关键词分类（[分类与标签](docs/taxonomy.md)），在平台市场里按这些筛选。
官方包来自开放应用：读懂它的业务内容与产品设计，按平台的对象、动作、状态与角色重新设计，不逐一复刻。
每个版本都是 [Releases](https://github.com/xuciro-commits/platform-packages/releases) 里一个不可变的制品，tag 为 `<id>/v<version>`，附 `SHA256SUMS`；`catalog.json` 保留每个包的全部已发布版本，平台市场按包聚合展示并支持按需切换版本。

下表“阶段”与各包 `package.yaml` 的 `listing.stage` 严格对齐（25 个非夹具正式包均已进入市场预览 `preview`，具备 `assets/cover.avif` 封面、双语词条与可重现发行构建）。

### 业务与配置应用（14）

| 包 | 最新版本 | 是什么 | 阶段 |
|---|---|---|---|
| [accounting](packages/accounting) | `0.3.4` | 总账凭证与账本事实、可配置 `gl.post/1` 过账规则、往来/成本中心/现金流辅助核算、银企对账、税务分摊、预算、三大财务主表与期间关账三守卫 | 预览 (`preview`) |
| [sales](packages/sales) | `0.4.0` | 客户档案、销售报价转订单、价格表与促销定价规则、带库存预留的销售订单、发货结转成本、销售开票及零售 POS 收银班次闭环 | 预览 (`preview`) |
| [purchasing](packages/purchasing) | `0.3.0` | 供应商准入与评分卡、采购请购与单位换算、多行询比价、累计占用控制、采购订单实时审批、收货暂估及采购发票清账 | 预览 (`preview`) |
| [inventory](packages/inventory) | `0.4.0` | 多仓层级、移动加权与 FIFO 成本层账本流水、库存预留、拣货装箱、到岸成本分摊、批次序列号包与库存核算维度 | 预览 (`preview`) |
| [manufacturing](packages/manufacturing) | `0.4.0` | 多层 BOM 与设计/比对/升级工具、工作站与工艺路线、生产工单与作业卡、停机记录、委外与来料加工及幂等 MRP 倒排 | 预览 (`preview`) |
| [quality](packages/quality) | `0.1.7` | 受控质检模板与抽样判定、版本化质量程序、不合格项与 CAPA 闭环、质量目标评审、客户反馈会议及设备预防性维保排程 | 预览 (`preview`) |
| [crm](packages/crm) | `0.4.6` | 线索首响时限与转化、以“下一步”驱动的商机管道、共享 `item-master` 产品关联、市场活动与预约、客户履约合同、邮件组及短信触达广播 | 预览 (`preview`) |
| [hr-core](packages/hr-core) | `0.2.4` | 员工档案与层级部门、实时余额假期额度、班次与每日考勤、入离职交接清单、主管审批请假与费用报销及财务付款 | 预览 (`preview`) |
| [assets](packages/assets) | `0.1.6` | 实物资产台账与领用归还流转、折旧计划、资产资本化与价值重估、维保班组、巡检日志与故障抢修工单 | 预览 (`preview`) |
| [projects](packages/projects) | `0.1.8` | 项目甘特排期、任务前置依赖与里程碑、项目模板、工时费率、计费工时填报、项目领料跟踪与自下而上进度汇总 | 预览 (`preview`) |
| [helpdesk](packages/helpdesk) | `0.2.7` | 售后支持工单、首响与解决双时限 SLA 策略、均衡派单、结构化升级、在保索赔核验、巡检计划记录与知识库 | 预览 (`preview`) |
| [erp-settings](packages/erp-settings) | `0.2.4` | 租户级 ERP 全局默认参数、分支机构、节假日日历、金额阈值授权规则、UN/CEFACT 标准编码字典及跨包设置中枢 | 预览 (`preview`) |
| [phone](packages/phone) | `0.1.2` | 经平台语音网关在浏览器内接打来电与外呼，通话记录自动关联往来单位联系人；实现 `call/1` 通话能力契约 | 预览 (`preview`) |
| [portal](packages/portal) | `0.2.0` | 多页面企业官网、交互式工作台能力展窗、四象限双模视觉素材库、官网咨询留资与内外同源的一体化知识库 | 预览 (`preview`) |

### 主数据包（5）

| 包 | 最新版本 | 是什么 | 阶段 |
|---|---|---|---|
| [corporate](packages/corporate) | `0.1.0` | 各应用共用的本企业与集团成员法人主体、统一社会信用代码、核准经营范围、不可变工商变更台账、开票资料卡、证照备案及商标软著域名产权台账 | 预览 (`preview`) |
| [party](packages/party) | `0.2.3` | 各应用共用的外部往来组织与联系人主数据，税号唯一校验与查重提示；业务应用以 `extends` 挂载领域字段 | 预览 (`preview`) |
| [geo](packages/geo) | `0.1.2` | 249 个国家和地区 ISO 代码及中国省、地、县三级官方行政区划代码，供地址与区域引用 | 预览 (`preview`) |
| [uom](packages/uom) | `0.1.5` | 量纲与常用工业/面积/重量计量单位（含台、套、箱、斤、亩）及精确正数换算系数，供库存、采购、制造、CRM 与工时共用 | 预览 (`preview`) |
| [item-master](packages/item-master) | `0.1.5` | 统一管理物料、商品及服务身份编码、共享仓库主数据、物料级多包装单位换算、树形分类计价策略、安全库存与提前期 | 预览 (`preview`) |

### 能力契约包（6）

| 包 | 最新版本 | 是什么 | 阶段 |
|---|---|---|---|
| [stock-contract](packages/stock-contract) | `0.1.3` | 跨包库存流水过账、冲正、预留、期间关账与子账本余额读取契约（`stock.post/1`、`stock.reserve/1`、`stock.close/1`、`stock.balance/1`） | 预览 (`preview`) |
| [gl-contract](packages/gl-contract) | `0.1.1` | 跨包总账凭证过账与冲销契约（`gl.post/1`，支持往来、成本中心、现金流与进销项税方向） | 预览 (`preview`) |
| [plan-contract](packages/plan-contract) | `0.1.1` | 跨包销售需求计划、在途采购供给读取与 MRP 采购请购单下发契约（`demand.plan/1`、`supply.order/1`、`supply.requisition/1`） | 预览 (`preview`) |
| [messaging-contract](packages/messaging-contract) | `0.1.0` | 跨包邮件与短信外呼投递契约（`message.send/1`），解耦业务单据与外部通道连接器 | 预览 (`preview`) |
| [lead-contract](packages/lead-contract) | `0.1.0` | 外部官网咨询、市场活动与合作伙伴渠道线索查重接入与多态下游溯源契约（`lead.intake/1`） | 预览 (`preview`) |
| [call](packages/call) | `0.1.0` | 电话拨号呼出契约（`call/1`），绑定实现前自动隐藏外呼动作入口，参考实现见 `phone` | 预览 (`preview`) |

## 平台验收夹具

所有包作者态统一位于 `packages/<id>/`。仓库另含 `application.production-provider`、`connectortrial`、`connectortrial-contract` 3 个独立验收包，使用 `listing.stage: test` 与 `listing.source.app: fixtures` 标识，只参与 CI 验收、不进入市场目录；测试制品临时构建，不保留历史副本。

## 开发

- [十分钟做出第一个包](docs/getting-started.md)
- [概念](docs/concepts.md) · [源格式](docs/format.md) · [包的种类](docs/package-types.md) · [版本规则](docs/versioning.md) · [测试](docs/testing.md)
- [开放应用接入：黄金路线](docs/intake.md)；按步骤做的版本是 Skill [`open-app-intake`](.claude/skills/open-app-intake/SKILL.md)
- [ERPNext v16 解耦重建长期计划](docs/erpnext/plan.md) · [源码普查](docs/erpnext/inventory.md) · [W1 库存设计](docs/erpnext/inventory-design.md)
- [发版](docs/release.md) · [自建包库](docs/own-library.md) · [评审清单](docs/review-checklist.md) · [分类与标签](docs/taxonomy.md) · [来源应用与接入顺序](docs/sources.md)

新包从 [`templates/app`](templates/app) 开始。每个 PR 都由 CI 用 `platform.lock` 钉住的那个平台的 `pkg` 校验：源能打成平台接受的制品，锁文件没有过期，
升级不会被平台拒、版本号升够了，`catalog.json` 与源一致，两次构建字节相同。合入后由工作流打 tag 发版。

在平台市场的“管理库”里加本仓库地址，市场就列出这里的包（`catalog.json`）。

## 仓库

```text
packages/<id>/    一个包一个目录：package.yaml、资源 YAML、README、CHANGELOG、LICENSE
templates/app/    新应用包的起点
docs/             开发文档
scripts/          检查、目录、Clean-Room 脚手架与发版脚本
catalog.json      市场目录（含全部已发布版本），由 scripts/packages.mjs catalog 生成
.claude/skills/   接入开放应用的 Skill
platform.lock     本仓库对齐的平台：发行版（如 v0.3.4）或平台的完整提交号；见 docs/release.md
```

## 许可

本仓库全部自有源码与官方自研产品包统一以 [Apache-2.0](LICENSE) 发布，每个包目录带自己的 `LICENSE`。与息壤主仓库采用相同的开放原则：个人与企业可免费使用、商用、自托管、修改、集成、再分发及销售衍生产品，无规模或用量限制，也不要求公开合法的闭源衍生作品。

使用与分发须遵守 Apache-2.0 的版权、许可、修改声明、NOTICE 与专利条款；第三方代码、素材和数据保留其原有授权及归属。从 GPL 授权的应用转换来的包不在这里，另在独立仓库按原许可发布。品牌及商标不因源码开放而获得额外授权。第三方独立开发的产品包由其作者选择许可证。

All first-party source and official first-party packages are licensed under Apache-2.0. Commercial use, self-hosting, modification and redistribution are permitted without organization-size or usage restrictions, subject to the license. Third-party materials retain their own licenses and notices; independent package authors choose their own licenses.

长期产品包工程执行器：[PackageLoop](docs/package-loop.md)；改进账本：[loop/IMPROVEMENTS.md](loop/IMPROVEMENTS.md)。
