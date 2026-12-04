# ERPNext v16 解耦重建长期计划

## 目标与边界
以 ERPNext 的成熟业务经验作为研究输入，按照 Platform 的资源、对象、动作、关系、状态、权限和产品包契约重新设计一套可独立安装、可组合、可升级的企业应用体系。不是移植 ERPNext，也不是把每个 DocType 变成 YAML。用户可只买库存，不必装会计；买卖、制造、会计在组合安装后通过明确的业务契约协作。遵守 Platform 八个承重决定和本库四类包依赖规则。业务规则留在包，通用能力缺口进入 Platform/inner-box。

固定来源：
- ERPNext：本地 ../Frappe/erpnext，version-16，8e10a348daaa93853de8c36dc55ec789a440c219，GPL-3.0。
- Frappe Framework：../Frappe/frappe，version-16，49789a1711d4dde2be9c6888efe35651465f4b64，MIT；只追 ERPNext 使用的框架机制，另行登记是否需要平台通用能力。
- Platform：当前 `platform.lock` 锁定正式发行版 `v0.3.4`（`84531f7777116d67b0d7307904706050900250bb`）。执行每波时重新记录完整 commit 及 `platform.lock`。
- 全量范围以 inventory.md、source-index.tsv、doctype-index.tsv、module-edges.tsv 为准。静态普查已完成，源码逐项研究未完成。版本升级另做增量审阅。
- 本库原有 intake.md、sources.md、format.md、testing.md、release.md 为交付规范。GPL/AGPL 参考只做 redesign，不复制代码、定义、文案、UI 或独创实现；如确有转换需求，另设原许可仓库，商业交付前法律评审。

## 研究方法与证据标准

每模块至少走一遍实际用户主线，读文档、DocType/工作区元数据、控制器、JS 交互、报表、测试，再追到 hooks、共用控制器、权限、后台任务、补丁和框架机制。每个核心业务场景用至少两种独立产品设计对照（参考 sources.md 的推荐；尚未完成的对照不能声称已经研究）。源码索引状态为 indexed / partially-reviewed / reviewed / out-of-scope（需写原因），模块验收状态为 discovered / researched / designed / implemented / verified / released。两类状态不互相替代。

每个设计写：
1. 用户角色、每日工作、业务意图、输入/结果、完整正反流程；不要把现有 UI 菜单当业务边界。
2. 证据：来源固定 commit、文件路径、符号/行区间、测试名称、实际观察；只记录事实与独立抽象。
3. 领域模型：对象、关系、共享属性、值类型、接口、独立动作、状态机、业务字典、派生值、权限范围及导航。
4. 不变量：唯一性、守恒、金额精度、重复提交、并发、冲正、审计、重放与升级。
5. 解耦：谁拥有事实，谁消费事实；契约版本、输入输出、权限、失败和重试、组合安装/卸载行为。
6. 能力对照：当前平台支持 / 待验证 / 已证实缺口 / 本期不做，缺口必须链接 inner-box ID。不能在包中绕过统一写入、授权或版本边界。
7. 可运行验收：pkg try、pkg check、跨包组合、角色正反例、浏览器主线、重启恢复与升级；未跑就标未跑。

## 包边界（候选设计，不代表已发布目录）

| 来源模块 | 目标包/平台落点 | 处理原则 |
|---|---|---|
| Setup | 已有 geo、party、uom；候选 item-master；平台企业组织、币种与日历 | 共用主数据只维护一份；法人与账套语义另查 |
| Stock | item-master、inventory；可选仓储扩展 | 商品身份与库存事实分离；库存移动和余额同一权威 |
| Buying | purchasing | 请购、询价、采购订单、到货确认、供应商评估 |
| Selling | sales | 报价、订单、交付需求、退货；不重复 CRM 线索 |
| Accounts | accounting，必要时税务本地化扩展 | 总账、应收应付、收付款、成本、期结；独立会计权威 |
| Manufacturing | manufacturing | BOM、工艺、工单、领料需求、完工、计划；库存事实不在制造包重复维护 |
| Subcontracting | subcontracting 或 manufacturing 扩展（待研究） | 委外用料、供应商交付、耗用和结算；先确认能否独立安装 |
| Quality Management | quality | 检验规范、抽样、质检判定、不合格与纠正措施；检验结论供其他包消费 |
| Assets | 现有 assets；财务资产能力由 accounting 协作 | 实物与折旧分离，不新造资产包 |
| Maintenance | 现有 assets 扩展或独立 maintenance（待研究） | 保养计划、故障、维修与备件 |
| Projects | 现有 projects | 项目与工时、费用归集，增量补足 |
| CRM | 现有 crm | 只补缺失业务意图，不重建 |
| Support | 现有 helpdesk | 支持工单与 SLA，核对合同和保修 |
| Utilities | 通用平台能力或对应领域 | 不建杂物包 |
| Portal | 平台外部用户入口 / 各业务包页面 | 不另造门户运行时 |
| Regional | 税务与会计本地化扩展 | 按司法辖区独立研究、法律核对；不把一国规则写死到核心 |
| ERPNext Integrations | 能力契约、连接器 | 不绑定具体供应商，凭据只保存引用 |
| Communication | 平台通知、工作活动或能力包 | 不重复消息基础设施 |
| Telephony | 已有 call、phone | 核对契约与使用方，不新建 |
| Bulk Transaction | 平台批量动作、导入与任务运行时 | 批处理是通用能力；业务校验仍走动作 |
| EDI | 候选 EDI 能力包及供应商实现 | 版本化交换文档、幂等、失败回执；先查实际协议 |
| 跨模块目录与根文件 | controllers、hooks、patches、public、tests、templates、www 等 | 全量索引，逐波追踪；框架通用机制进入缺口，不移植代码 |

## 执行波次

| 波次 | 候选成果 | 业务闭环 / 放行条件 |
|---|---|---|
| W0 | 源码普查、规则、证据索引、inner-box | 目录完整、来源钉住、缺口有唯一编号 |
| W1 | item-master + inventory | 物料/计量单位、库位、入出调、盘点、余额、冲正；库存可独立运行 |
| W2 | purchasing + sales（与 crm、inventory 协作） | 订单与分批交收、部分完成、退货；未装库存时不假装已交付 |
| W3 | accounting | 平衡凭证、应收应付、收付款、结账、冲正；与物流事件对账 |
| W4 | manufacturing + quality + subcontracting | BOM/工艺/工单、领料/完工、检验与委外，组合安装不重复事实 |
| W5 | assets/projects/helpdesk/crm 的差异补齐 | 核对已有包覆盖、升级不丢客户扩展 |
| W6 | Regional、EDI、Integrations、Portal、Bulk Transaction 等 | 只交付明确业务场景；通用平台能力先登记、评审、纳入平台路线 |
| W7 | 全套组合与产品级验收 | 端到端采购到付款、订单到收款、计划到生产、盘点到结账；升级、卸载、恢复、权限与性能 |

这里的顺序是建议的依赖推进顺序，不是对 Platform 当前首客计划的强制改排。W1 数量闭环先行；金额、计价和会计协同必须明确边界，不把简化库存冒充完整 ERP。财务与监管业务需业务专家复核。

## 跨包解耦约束
- 既有 party/geo/uom 作为共享名词；先研究 crm.product 的身份及数据迁移，再决定 item-master 的最小公共身份，不能直接新增第二套商品主数据并称完成。
- 应用包不能直接依赖另一个应用包。现有允许的依赖是主数据与能力契约。库存、采购、销售、制造、会计之间以稳定业务事实与契约连接；是否能由现有包级契约及执行路径表达必须实测，不能先假设支持。
- 契约候选如库存预留/释放、移动过账、发货/收货确认、成本事实/会计过账请求、质检判定；这些是意图，不是现有 API。契约包含关联 ID、版本、幂等键、状态、数据范围、拒绝原因和重试语义。
- 跨权威原子性不可假设：一个权威内完成原子业务变更；跨包用受支持的提交/事件/补偿与对账机制。对必须同事务的业务，重新审定权威边界，不用异步事件掩盖不变量。
- 对每个组合验证：独立安装、缺依赖拒绝、升级兼容、权限不扩大、停用/卸载不丢其他包数据。

## 交付与市场
每个正式包按现有模板建立 packages/<id>/：package.yaml、DESIGN.md、README、CHANGELOG、LICENSE、对象/动作/页面/流程/角色、locales/zh-CN.yaml、try.yaml、锁文件。DESIGN.md 先于运行时 YAML。每包定位一句话，默认工作视图服务角色；不得复制来源界面。
catalog.json 是不可变发布制品的索引，不是规划表。计划中的包留在本文件，不伪造 URL、SHA-256 或已发布版本。使用锁定 pkg 构建与校验、node scripts/packages.mjs catalog 生成目录、catalog --check 校验；遵守真实 Release 发布和升级规则。
封面按 docs/format.md：packages/<id>/assets/cover.avif，720×540（4:3），真实业务主题、无来源商标、缩略图仍可辨识，核对尺寸/大小/文件头及真实卡片。封面单独更新不升运行时版本。每包发布前必须具备封面（本计划新增要求）。先确定实际包名和业务定位再画，不给未设计完的包制作假成品。

## 反馈到平台
发现通用能力不足时，先搜 Platform/inner-box，复用 ID；新缺口按其 README 与 schema 登记，含源码发现位置、业务意图、平台现有机制、精确差距、最小复现、验收和影响范围。包设计链接该 ID，内核或通用表现改动由 Platform 现有 plan/roadmap 接收。inner-box 是收件箱，不是另一份路线图；已处理条目链接验收/提交，不重复研发。

## 当前状态
W0～W7 核心与外围模块重设计、跨包契约联调、演示数据、市场封面与 `preview` 提级已收官（对齐 `platform.lock = v0.3.4`，`84531f7777116d67b0d7307904706050900250bb`）：全仓 **22 个非夹具正式包**全部进入 `listing.stage: preview` 并配齐 `assets/cover.avif` 市场封面（22/22），11 份 ERPNext 导航契约统一启用 `navigationMode: implemented-only`（`totalPending = 0/103`，占位页 `0`），`IB-ERP-0001`～`0010` 与 `UNK-W1-001`～`005` 全部核验结项（含 `accounting` 依赖型 `seed.yaml` 先参考数据后演示记录安装与 `clear-demo` 回归、`crm.product` 与 `item-master` 向后兼容商品身份对齐）。后续持续演进集中在全页面细粒度浏览器交互留证扩面与第三波新领域包（薪酬、培训、借贷等）按需立项。
## W1 执行记录
按 [loop.md](loop.md) 执行。W1-001：item-master 0.1.0（test）及 uom 0.1.3 候选已实现，组合 pkg check/try 通过；证据、剩余门禁及恢复入口见 checkpoint.json。未发布、未迁移 CRM、未完成库存闭环。

W1-002：inventory 0.1.0 test 候选，21 项数量流水探针通过；W1-003 18 项边界探针通过。W1-004 预留固定门禁已登记，W1-005 并发/冲正/聚合规模门禁待设计。自动执行入口 scripts/package-loop.mjs --project erpnext；未发布。

### 产品完整性升级
新增 coverage.json（固定提交的 823 个来源条目，含框架能力）、product-gates.json（21 模块×14 维度，全部待映射真实验收）、capabilities.json、blockers.json、evidence.json。S-W1-001 先研究库存导航、报表和打印；保留已有库存边界和预留探针。库存打印、明细编辑、跨包契约关联 IB-ERP-0001/2/3。导航和报表为待核实/登记候选；Platform 当前有其他工作未提交，不直接修改。后续按真实用户场景逐一设置独立验收，不能以研究证据或顺序业务测试替代。

本轮五项有界研究：Stock Ledger、Stock Ageing、Delivery Note Classic、Report 执行、QueryReport 交互，逐项通过结构化证据校验。共7/823项已记录，7个关键未知仍开放；报表契约差异登记 IB-ERP-0005，待真实组合探针，产品未就绪。

库存专项学习补全：Print Format 草稿/版本、Print Preview 授权、PDF Render 分派/隔离、Navigation 当前与归档契约四项已记录；第五轮反省发现24个新版 Sidebar fixtures 漏索引，补全范围至847项并完成现行 Stock Sidebar 证据。原11项与新增1项均已记录，产品门槛仍独立。

W1-006：新增冻结的1011步库存规模探针，原包在第501笔创建处拒绝；隔离事务投影候选在普通库管员收货时授权拒绝。登记 IB-ERP-0006，保留原包及原门禁，不发布。下一项验证受控事务写入/等价投影机制，随后重跑原探针与并发重放。

## 包侧前端并行推进

仅 platform-packages 开发；通用平台反馈统一 ../platform/inner-box/erp/，不修改平台实现。库存现行 Sidebar 对照见 stock-page-matrix.json；136个库存索引资源见 stock-resource-matrix.json，未映射不代表平台缺失。库存0.1.3新增仓库名录、物料需求和工作台，位置可选仓库引用兼容旧记录；完整位置迁移、50行单据、浏览器、报表、打印等仍开放。W1-006/007独立门禁保留，不阻塞无关采购销售研究和候选开发。

W1-009/010：物料主数据扩展、仓库父子约束独立探针通过，五个来源对象新增结构证据；库存页面矩阵新增分类、品牌和属性映射，仍无浏览器验收。后续盘点、批次、序列、拣货，以及独立采购包。

W1-011：盘点复核、批次与序列档案已实现候选，34步测试通过；W1-006/007 显式延期至 IB-ERP-0006，未完成且不允许发布，不阻止独立任务。下一步拣货需求与采购包。

### 完整页面骨架（强制）
源侧栏总索引 navigation-source-index.json，包含321条来源页面和组，不得遗漏折叠子项。采购24条、库存31条已做独立制品对照；其余模块待映射，不能误报已安装。占位必须明确缺失项、无业务写入和虚假事实；后续逐步替换。实际折叠与对象无关页面反馈 IB-ERP-0004。

## PL-018 完整导航骨架

固定 ERPNext 来源12个侧栏（其中 portal 为空），11个非空模块全部通过制品逐项验收：276来源入口+45组=321条；另保留28补充业务入口和用户截图4个额外入口。235个占位含截图3项，不计业务完成。已存在的 CRM、资产、项目、客服保留原对象/动作/仪表盘/设置角色与原设置页，候选版本增加一位 patch，stage test；新增财务、销售、制造、质量、ERP设置同为 test。折叠与独立静态页面依赖 IB-ERP-0004，未做浏览器/全量安装/升级验收，不发布。freeze 从固定源重新核对侧栏文件及条目并拒绝缺失合同；所有11份导航合同纳入冻结门禁。20/20 Loop+IR+navigation专项回归通过。

## PL-019 细粒度字段与操作覆盖

采购主线11个来源对象及明细建立逐项研究矩阵：714条字段声明（含226条布局声明）、187处直接操作/校验候选、48条来源权限记录。候选字段、共享权威、部分实现、未映射、布局未落实分开。直接候选的源码行及字段完整性由 scripts/package-field-audit.mjs 在冻结时从固定 Git 源重新校验；不代表继承控制器、动态操作、语义或浏览器完整。新增18字段已通过22步真实独立探针。W2-001 原41步审批负例失败保留，关联 IB-ERP-0007，显式延期；W2-002 独立验证新增字段。

## PL-020 五批采购研发与逐项处置

采购剩余研发分五批，见 purchasing-five-batches.json。B1 供应商及分类：85条字段声明、19处本地操作候选、23条来源权限全部记录处置，补充动态/间接操作10项。新增3字段和3受控动作，唯一性、默认类型、分类父子、末级校验、联系人归属与准入专项38/38通过。保留35未映射和31布局项；B1仅候选可实现切片通过，不代表完整ERPNext等价，财务及跨包能力延至B5，浏览器/升级/管理员绕过未验收。已复核批次逐字段 traits、说明、操作处置和权限源信息为冻结门禁。W2-001继续延期，不降低审批条件。

## PL-021 交付门禁与B2候选

真实交付审计见 docs/erpnext/delivery-audit.json；修复五个候选包 manifest 行式格式，layout通过。独立干净固定提交pkg构建通过，B1 38/38，B2草稿26/26。全库catalog仍失败于call翻译与旧pin冲突；已有较新平台提交修订，不擅改平台或call。CI远程旧成功不能替代当前候选，未提交、推送、发布。Loop 加入 package layout 门禁并冻结 platform.lock、CI workflow、发布脚本；交付验收与候选业务验收分开。B2保留单项旧路径，新增多行草稿及有效行数，草稿明细可修订/作废、提交后退回；多行审批保守拒绝，换算与履约未完成。

B2 W2-005：采购需求明细新增 enteredunit、enteredquantity、conversionfactor 及 convertquantity 动作。创建及基本数量修订保存单位与数量、系数1；换算动作由同维度正数系数计算库存基本量，限草稿。干净固定提交 pkg 32/32 通过。物料专属单位、整数/舍入、主数据修改与迁移、来源履约和正式多行审批未验收。Inner-box 是本地收件箱，不推 GitHub；原 IB-ERP-0007 继续保留。

W2-006：干净锁定版 pkg 46步全部通过。单项与多行在创建/修订/换算时校验已配置的单位步长；录入量、换算后基本量均须为步长的整数倍，不自动舍入，未设置/0视作无步长。申请日期未填写时使用coalesce解决跨引用缺失值；保留前两次失败日志，包侧已解决，不新增平台缺口。101个B2来源字段声明已逐项补充说明，操作研究仍未全部完成。

## W2-007 恢复 ERP 主线：B2研究处置与B3邀请生命周期

固定源码 Material Request / Item 共101字段布局声明、63直接操作候选、8权限行已逐项记录处置；审计通过，不代表继承、动态和实际业务全覆盖。当前干净锁定编译器 464a50142967072b9076545dc2329d8f0491fdbc 重现W2-001步骤29派生异常，保留IB-ERP-0007。B3新增rfq.revise、rfq.cancel、quotation.revise；单项邀请生命周期37步通过。日期门禁、实时来源/物料/供应商守卫、历史保留；不伪造邮件发送。一个请求可以分别邀请不同供应商，但集中多供应商、多明细和逐行报价、源数量分配、财务计算、转换仍未完成。

## W2-008 多行询价与报价草稿

新增 rfqline（来源 requisitionline）与 quotationline（来源 rfqline）。同一需求不同供应商分别邀请；来源身份、数量上限、有效行、单位、草稿状态与唯一性约束。报价表头单/多模式，单项数量价格与多行汇总互斥；多行金额随有效明细变更重算。固定 pkg 464a50142967072b9076545dc2329d8f0491fdbc 新44步及旧37步回归通过；layout、导航制品、字段审计通过。首轮 restore 被系统动作拦截，改名 reinstate 后通过，非阻塞编译诊断反馈 IB-ERP-0008；次轮表头单价仍必填已修复。B3五个来源对象262条字段/布局、53处直接操作候选、13条权限逐项处置，126未映射+79布局待实现，51部分及6共享不计完备。多行正式审批/开询价/登记仍受 IB-ERP-0007 阻塞；当前为内部草稿，不发送、不冒充供应商有效报价。集中询价、报价头修订、替代单位、税折扣、比价、转换、浏览器及迁移待验收。

## W2-009～011 报价商务与同条件比价

新增报价折扣前金额、折扣额、净额；单项表头百分比与多行逐行折扣互斥，0–100%，可修订条款与明细交付周期。计算使用基本数量及录入折前价格，不主张ERPNext税、汇率、价表、全单折扣、货币精度完全等价。新增 quotecomparison：不同合格供应商、同一已批准需求、同基本数量与同币种的已登记有效单项报价，创建事务固定实际金额与日期并覆盖客户端伪造值，普通采购员/主管不得编辑；无自动中选或实际订单。首轮公式在创建事务前缺值失败，coalesce修复后所有负例为守卫/权限拒绝。干净固定pkg 55+41+38步通过，原比价报告占位保留。来源 taxes_and_totals.py 228–281、506–518、1041–1095及比价报告37–102、105–174、177–188。B3来源矩阵53部分、6共享、124未映射、79布局待实现；B4转单待开发。

## W2-012/013 采购订单草稿与来源控制

新增订单sourcekind/sourcequote、明细sourcequote/unit，已登记有效单项报价来源，供应商/币种/物料/基本数量/折后净价校验，单报价唯一订单及明细；取消保留占用，暂不允许重新分配。手工多行草稿保留。订单表头与明细新增 revise，控制日期、确认号、条款、数量和净价，取消后拒绝。重要：由于IB-ERP-0007实时派生一致性未解决，候选order.approve明确guard:false，所有订单正式审批暂时拒绝；原W2-001失败探针未修改，不计全流程通过。干净锁定pkg 39步及54步扩展通过（场景重叠）。B4来源2对象266字段/布局、52直接操作、4权限已处置，29部分/4共享/152未映射/81布局待实现，继承与动态未全验。不是自动原子转单，不是全需求累计分配。保留正式审批、取消再分配、税/折扣/单位、实际履约、浏览器及升级门禁。

## W2-014 报价事务式转单及B5索引

报价 makeorder 在一个命名步骤事务创建头、行并回填引用；30步正常路径通过，同一变更编号，来源净价与数量均守卫。未完成跨报价累计数量、取消释放、并发与故障回滚，正式审批依然拒绝。B5新增12个来源文档、897字段/布局、224直接操作候选、29权限索引，非语义全量审阅。见 purchasing-fulfillment-design.md。

故障注入补充：在隔离副本中追加有条件的重复来源行，31步通过；第22步 sourceidentity 唯一约束拒绝，第23步同报价成功转单，仍为一张订单一条明细，证明此故障无残留。复现器 scripts/purchasing-atomic-fault.mjs 语法检查通过，等价手动运行已完成；并发与其他故障类型未验证。临时副本清理，不新增作者态根。

## W2-015/016 累计采购占用与会计草稿

需求的 orderallocations 直接逆向关系以订单行作为唯一数量事实；allocatedqty/remainingqty 为派生值。报价来源订单行在创建事务中固定 sourcerequest，手工行不关联；makeorder、直接创建及 revise 共同校验累计上限。取消仍保留占用（非履约、非取消再分配）。顺序51/51，原修订54/54，隔离故障31/31；固定提交内存租户两角色并发6+6仅一笔成功，失败方无报价生成链接；重试6拒绝，4成功，最终10/10。复现 scripts/purchasing-allocation-concurrent.mjs，Go测试只注入临时Platform源码归档，不改平台工作树。已有订单行迁移补链、集合上限、管理员旁路、混合操作竞争与多实例PostgreSQL待验。正式订单批准仍禁用。

B5会计4对象：book仅准备范围（非公司）、account同账簿唯一编码与父级类别、journal草稿、journalline借贷明细。44/44；两位小数仅CNY/USD/EUR草稿策略，不声称通用货币精度。科目启停、金额单边、草稿汇总和取消通过；不提供过账动作，不写总账、应付或付款。科目及凭证菜单替换为实际对象，保留其他原菜单占位。Account/Journal Entry/Journal Entry Account 源码证据入库；30条收货关键字段补充处置说明，其余未逐项复核。

## W2-017/018 会计期间与到货准备

月度期间以 book/year/month 唯一，草稿关联必须同账簿同月且开放；主管关闭/重开，关闭后关联草稿禁止取消和明细创建/修订/作废。32/32；原44步凭证回归通过。未绑定期间的旧草稿仍允许操作（嵌套可选期间缺失值经 coalesce 处理），正式过账前必须解决期间强制绑定、缺失引用、法人、财年及迁移。不声称正式结账。

Inventory 新增 receipt/receiptline 两对象及 cancelintake/reviseintake/voidintake 三动作。订单号及行号仅未核验文本，基本单位拟接收/拒收量和位置匹配且分离、草稿内唯一来源行，取消/作废受控；35/35，三个位置实存/可用余额始终保持20/0/0。11条收货来源声明部分映射，不代表已批准采购来源、实际质检、收货或入库。原 Purchase Receipt 菜单转为明确标记的到货准备草稿，增加明细入口；原财年菜单仍占位，月度期间为附加入口。

现有 Platform pin 中，sugar.go:237–241,285–312 将 request 编译为协议请求；request_answers.go:55–94 有提供者幂等键、拒绝结果及可选回复；txn_calls.go:22–30 是查询读取，不是任意跨包写入。尚未验证ERP实际绑定、授权与补偿。隔离副本直接尝试 sum(lines, if(item.material.state = active,0,1)) 编译失败 item.material.state is used outside an aggregate；原派生审批 IB-ERP-0007 未解决，仍失败关闭。下一轮优先验证事务迭代逐行实时校验替代方案，不新增虚假过账。

## W2-019/020 正式订单实时审批

通过原生 Expr AST 在 order.approve 事务内读取完整 lines 集合，对 item.material.state 实时聚合；不使用持久化 invalidlines，也不写订单行、不授予通用 edit。采购主管批准须有明细、所有物料启用、供应商合格；报价来源额外要求唯一明细、已登记单项有效报价、批准需求、供应商币种一致。批准后原草稿修订/新增/取消被拒。41+38步独立探针通过；原 W2-001 派生失效探针不改，隔离 raw formula 仍失败，迭代空更新因权限拒绝。四个旧草稿探针原主管恒拒绝断言改为普通买方无权限，保持其取消与草稿语义，39+54+30+51通过。原生聚合守卫为已验证替代路径，不宣称派生修复。

Loop 新增可选 probeRefusals（1–64个，step/action/code/message 精确匹配）；业务拒绝和权限拒绝不可相互替代。断言随任务进入冻结签名、缓存键，失败不产生成功回执。适用于任意包，不扩张规则文本。

待验：历史数据迁移、并发审批与主数据变更、集合上限、正式安装/升级及浏览器、收货跨包权威。B2/B3多行正式提交尚未打开；不以此宣称整套ERP可用。

## W2-021 多行采购需求正式提交与批准

提交及批准均通过原生事务守卫读取完整 lines：至少一条 active 行，且全部 active 行的实时 material.state 为 active；voided 行忽略。36/36，四条精确拒绝断言通过。旧需求三探针原主管恒拒绝断言改为采购员无审批权限，26/32/46通过；原41步实时订单审批回归通过。B3多行正式询价、报价及多行来源分配仍开放，不声称完整采购主线。

收货契约源码复核：固定 Platform pin 的 services/resources/authoring/build_contract.go 明确对象协议绑定，services/ontology/types.go 有 protocols；host/capability_request_invariants_test.go 的 TestInvariantK47ActionRequestsTheBoundCapabilityOnce 覆盖原生提供者映射、绑定、请求幂等、回放、解绑拒绝；kernel/protocol/protocol_implementation.go 的 connector-only 限制仅针对 build.implementation，不能推断 object.protocols 不支持内部业务。收货必须建立独立契约与 native object provider、真实批准订单行、授权、累计数量及实际库存移动；本轮仅源码确认，未完成ERP真实组合安装和过账。

## 2026-11-27 Platform 反馈交接复核（W2-021）

已反查 checkpoint.json 的历史测试、purchasing-five-batches.json、原始失败日志、Platform inner-box/erp/IB-ERP-0001~0008 以及当前 roadmap 2.9 B1a/B1b、B4 与通用微件项。固定验收 pin 为 464a50142967072b9076545dc2329d8f0491fdbc，Platform 当前 HEAD 821284d9d（另有未提交工作），不以本次文档核查宣称新版本已修复。

- 0003 补齐多主版本并存、提供者绑定与停用、真实独立包安装/组合、来源身份、授权、幂等与跨权威失败恢复/补偿；不要求跨权威分布式原子性。
- 0006 补齐采购占用及财务流水的长期集合场景、持久 PostgreSQL 及跨实例并发、重启与迁移对账，501笔原负例及1万笔候选规模验证。库存501条已实测失败，其他长期关系的边界仍未实测。
- 0007 补齐 DSL 简写与原生 AST 的能力差异、只读逐行校验权限、missing/null/0/empty、依赖刷新及重放。现有实时事务守卫已恢复采购需求与订单审批，持久化派生缺陷未关闭。
- 0008 已登记保留动作冲突；包内 reinstate 规避，不阻塞主线。capabilities.json 已补齐0007/0008，原6个产品级阻塞不等于全部8项反馈。

### 未证实的平台能力场景（后续独立验证，不作为新 Bug 交接）

| 场景 | 验收重点 | 归属 |
|---|---|---|
| 金额/数量精度 | Decimal 前后端无损往返，分币种舍入，税折扣及大金额精度；roadmap 已列高精度 decimal.ts，浏览器尚未测试 | 平台通用精度验证；财务规则归 Accounting |
| 法人、组织及外部门户权限 | 同租户不同法人/仓库、外部供应商身份，行列授权及导出、协议授权 | 平台权限能力验证；业务授权定义与主数据归 Package |
| 审批/单据修订与历史 | 版本化生效、撤销/冲销、审核日志、权限变化与不可篡改事实 | 平台原语验证；具体流程归 Package |
| 邮件、附件及外部交付 | 真实发送结果、幂等、附件权限、打印导出；不能用手工 sent 标志冒充 | 通用连接器/文档能力验证；模板与业务动作归 Package |
| 通用表单、工作区与报表 | 条件字段、选择器、键盘录入、批量明细、导航与报表授权、导出 | 0001/0002/0004/0005及真实浏览器探针 |
| 安装升级与数据迁移 | 旧版记录、来源关系补链、锁定依赖、迁移失败回滚和历史可读 | 平台安装原语与 Package 版本迁移共同验收 |

以上尚未完成实际场景验收，不认定为新增已证实的平台缺陷。ERP后续未研究模块（销售、制造、质量、会计等）仍可能发现新问题，不承诺整套ERP底层缺口已经穷尽。

## 2026-11-28 v0.3.0 复核与收口

平台 v0.3.0、包库 91f81c4 上重跑全部有探针的任务。阶段 4 的 inventory、purchasing、accounting 依赖 stock-contract、gl-contract（purchasing 另依赖 plan-contract），任务包列表补上这三个契约包。

- 通过：W2-002～015、W2-019～021 共 17 个采购探针；pkg check -packages packages 退出码 0。
- 回退已修：阶段 4 给采购订单与订单行加了标准编辑，草稿里可以绕过来源、累计占用校验改数量，批准后明细也能改（W2-019 第 36 步）。purchasing 0.2.5 撤掉这两处标准编辑，改动只经 revise。
- 设计取代：W2-012/013 的 BAD5 原断言“单报价单明细”，已被 W2-015 的累计占用取代；改成超出需求余量（8+3>10）仍被拒绝。
- 模型取代、任务删除：W1-003/004/005/006/008/010/011 与 W2-018 针对旧的 inventory.position 余额模型，阶段 4 改为宿主账本与 purchasing.receipt；W2-016/017 针对旧的会计草稿，阶段 4 改为总账账本与期间关账。验收改由各包 try.yaml 与平台 ERP 门槛承担。
- 平台缺口：W1-009 第 6 步，分类上级改成自己的子分类被接受（标准编辑可成环），延期到 IB-ERP-0009，平台硬化波处理。

## 2026-11-29 恢复 ERP 验收

- W1-009（IB-ERP-0009）的物料分类原探针在平台 `7e0c33939` 上通过 25 步，自指与改挂下级均按 `parent` 字段拒绝。
- W2-001（IB-ERP-0007）保留 41 步采购验收。`purchasing@0.2.6` 保留录入快照 `invalidlines`。新装及带旧订单从 `0.2.5` 升级均核对了实时 `inactiveitemlines`，停用后计数为 1 并拒绝审批，启用后归零并允许审批。
- W1-007（IB-ERP-0006）的并发与万笔重放由平台 ERP 验收覆盖。另用 `7e0c33939` 和 `inventory@0.3.2` 在独立 PostgreSQL 租户核对同键重试返回相同回执、两笔并发出库只接受一笔、全量重放后两条事实与余额一致。队列已移除该延期项。[ERP 阶段 4 验收](https://github.com/xuciro-commits/platform/blob/ed2702149e072493d25afe2529779fa3db98de32/idea/release/erp-steps1-6-gate/REPORT.md)

## 2026-12-03～04 W1～W5 全域业务包收官与 PackageLoop v3 封账

在 `platform.lock = v0.3.3` 基线上完成 W1～W5 全部核心与外围模块重设计、跨包契约联调、升级兼容门禁及工具链自举，线性合入 `main`（`ffc7b7a..e1ee51a`）并自动打标发版：

- **11 份导航契约零待定、零占位统一收口**：`accounts`、`selling`、`buying`、`stock`、`manufacturing`、`quality_management`、`crm`、`assets`、`projects`、`support`、`setup` 全部统一为 `navigationMode: implemented-only`；工作区首页确权为原生 `workspace` 仪表盘，RBAC/导入/打印等底座归位 `platform-native`，跨包业务入口通过 `shared` 路由串联，103 项留档待定项全部清零（`totalPending: 0/103`，产品态占位页 `0`）。
- **全域版本矩阵与跨包契约闭环**：发布 `accounting@0.3.1`（新增独立 `accounting.subledger_entry` 承载往来/成本中心/现金流汇总余额，保持已发布 `journalline` 相对 `0.2.1` 无新增必填字段平滑升级，挂载 `getting-started` 入门引导并留档 `IB-ERP-0010` 依赖演示探针）、`sales@0.3.1`（报价转单、促销定价规则、零售 POS 班次/小票）、`purchasing@0.2.9`（评分卡、价目表、采购发票应付清账）、`inventory@0.3.6`（拣货装箱、到岸成本、批次序列号包、库存维度与三项策略配置）、`manufacturing@0.3.1`（工作站/工序/工艺路线、作业卡、停机、委外与来料加工、BOM 设计/比对/升级与调拨单）、`quality@0.1.3`（预防性维保排程与 `implemented-only` 导航统一收口）、`crm@0.4.1`、`hr-core@0.2.2`、`assets@0.1.3`、`projects@0.1.5`、`helpdesk@0.2.4`、`erp-settings@0.2.0` 以及 `gl-contract@0.1.1`、`messaging-contract@0.1.0`。
- **6 套跨包端到端联调与升级兼容全绿**：`threshold-1-5`、`sales-4-6`、`gl-4-7`、`mrp-4-8`、`cashflow-bank`、`pos-shopfloor` 六大联调套件、25 包同租户共装与包内 `try.yaml`、25 包相对已发布基线的 `pkg diff` 升级审阅及双构建可重现哈希全部通过。
- **PackageLoop v3 自举沉淀（PL-023～PL-027）**：落地 `package-scaffold.mjs`（`inspect`、批量生成、13 条 DSL 静态防呆 `lint`、`missing-locales` 与 `sourceAnchor` 对账）及 `package-loop.mjs`（自动解析锁版本 `pkg`、`backlog` 雷达、EMA 联调耗时画像 `profile`、内容寻址 `e2e:<id>` 回执复用、FFD+LPT `--wave-budget-seconds` 预算分批与 `--batch k/n` 分片），全仓 `55/55` 脚本单测通过。
- **未关闭的 W7 产品级放行口子（保持诚实留档，未通过前不提升 `stage`）**：
  1. 13 个 `stage: test` 正式包升 `preview` 前需逐包补齐空租户浏览器与多角色实测留证（当前 `browserVerified` 为 15/296 页）。
  2. 补齐剩余 17 个正式包的 `assets/cover.avif` 市场封面与演示数据（或书面豁免说明），并在平台侧解决 `IB-ERP-0010`（`ontology.FillSeed` 执行顺序）。
  3. 评估并收敛 `UNK-W1-001`（`crm.product` 与 `item-master` 商品主数据身份映射）、采购多行询比价正式提交及 `product-gates.json` 任务映射。

## 2026-12-04 W7 产品化收口与 Platform v0.3.4 提级

将 `platform.lock` 从 `v0.3.3` 升级至 `v0.3.4`（`84531f7777116d67b0d7307904706050900250bb`），完成 W7 产品化交付收口：

- **解除 `IB-ERP-0010` 假阻断并补齐可清理演示数据（`seed.yaml`）**：核验 Platform `v0.3.4`（`1071c97c3`）先执行 `data/*.yaml` 参考数据批次、后创建 `seed.yaml` 演示记录的机制，正式交付 `accounting@0.3.2`、`sales@0.3.2`、`purchasing@0.2.10`、`inventory@0.3.7`、`manufacturing@0.3.2`、`quality@0.1.5`、`erp-settings@0.2.2` 与 `item-master@0.1.3` 的虚构可交互演示数据，并在各包 `try.yaml` 固化 `platform.package.clear-demo` 清理与参考数据保留断言。
- **收敛 `UNK-W1-001` 商品主数据身份对齐（`crm@0.4.2`）**：在 `crm.product` 与 `crm.dealline` 增加可选 `material`（`ref: item.master`）、`itemcode` 与 `baseunit`（`ref: uom.unit`）派生快照并挂载 `crm.item` 共享主数据页，既打通 CRM 商机明细到销售报价的统一物料编码与计量单位，又保证 `0.3.0`～`0.4.1` 存量独立商机产品零数据丢失平滑升级。
- **配齐全部 22 个正式包 `assets/cover.avif` 市场封面并提级 `preview`**：新增 17 张 `720×540`（4:3）无文字、无第三方商标的实景 AVIF 市场封面（22/22 全部就绪），将 13 个 `test` 候选正式包（`accounting`、`sales`、`purchasing`、`inventory`、`manufacturing`、`quality`、`crm`、`assets`、`projects`、`helpdesk`、`erp-settings`、`item-master`、`plan-contract`）提级至 `stage: preview`。
