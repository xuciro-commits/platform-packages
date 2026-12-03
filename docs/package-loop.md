# PackageLoop — 通用研发质量控制器

执行主体：当前对话中的研究者直接完成研究、设计、实现、反省。控制器只执行确定性检查与数据整理，不启动任何模型或其他智能体。不安装常驻服务，不自动发布。

## 操作

    node scripts/package-loop.mjs freeze --project erpnext
    node scripts/package-loop.mjs run --project erpnext --resume
    node scripts/package-loop.mjs status --project erpnext
    node scripts/package-loop.mjs reflect --project erpnext
    node scripts/package-loop.mjs audit --project erpnext

run 复验正式包与研究证据；已通过则推进，失败则生成 next-task.md 并退出，等研究者直接修复后重新执行。不会自动调用任何 CLI 模型。冻结门禁变更须显式 --accept-changes 并复验。

验收用 `platform.lock` 对应的 `pkg`。本机已装的 `pkg` 版本不同时，通过 `PACKAGE_LOOP_PKG` 指定按锁构建的二进制。

## 自我优化与棘轮

每次检查归档原始结果；反省按固定问题类别聚类，不重复增加指令。reflection.json 保留累计次数、最多3个证据实例、最近4条相关结果和有限改进候选。已验证的控制器改进写入 loop/IMPROVEMENTS.md，修改控制器后独立回归。历史上下文压力触发单项研究批次和更短失败摘要。规则集合 loop/rules.json 最多10条、2600字节；冻结后数量和字节只能持平或下降，拒绝重复规则，语义冲突仍需人工审阅及行为回归。硬门禁由程序执行，不靠规则文字。

上下文简报最多12000 UTF-8字节，默认每次研究2项，压力下1项，最多4条相关证据及4条相关历史；原始日志和完整证据不删除。状态只保存最近32个事件，events.ndjson 持久化完整历史。此限制适用于控制器生成的简报，不代表能控制当前对话模型内部实际上下文。重复相同失败两次而没有验收进展时标记 review_required；不进行无效自动重试。

## 外层学习与产品完整性门禁

项目配置 quality 指向 coverage、evidence、productGates、capabilities、blockers。scope 与产品门禁、能力矩阵和阻塞清单由维护者冻结；evidence 是可追加的学习成果。study 任务按冻结 feature 列表收集原始 Git 提交中的源码行区间、用户意图、观察、设计、反例及未知项。程序检查结构、来源、范围及必填字段，只称 evidence_recorded，不宣称理解正确。关键未知项未关闭时不可判定产品就绪。产品门禁必须对应真实通过的实现任务，未绑定门禁保持 unverified；平台阻塞优先于测试通过。旧的最小业务探针仍可独立验收，但不代表产品完整。

    node scripts/package-loop.mjs audit --project erpnext

队列结束且产品范围未满足时为 product_scope_incomplete，不自动发版。当前外层基线是静态来源清单加人工冻结的产品维度，不是自动完整性证明；仍需补动态调用、异常场景、语义审阅、浏览器及跨包专项验证器。

## Safari 用户确认反馈桥

详见 [PackageLoop Safari Bridge](package-loop-safari.md)。仅投递有界任务草稿，用户确认发送，回执通过 MCP 写入本地账本；不读取网页模型输出，不启动常驻模型或自动提交。

冻结前校验固定 Git 提交的所有 coverage 主路径及 requiredAnchors。requiredAnchors 为特定研究项要求的补充源码，不是全局强行套用某一语言。控制器本身也进入冻结输入。

覆盖清单可声明 discovery 规则（固定仓库、锚定路径模式）。冻结校验反向检查匹配路径是否都被索引，防止仅验证已有清单而遗漏新版资源。归档资源与当前资源分开标记，保留迁移证据。

## 增量恢复与验收回执（PL-015）
冻结保留门禁签名未变的连续完成前缀；旧格式或公共控制器变更须复验。成功回执绑定任务、探针、冻结输入、完整 packages 树、platform.lock、验证器和环境指纹及原始日志哈希。失败不缓存。status/audit 区分历史与当前有效验收。run --max-steps N 限制新验收任务数；历史任务即使队列结束也复验；尝试或无进展超限进入 review_required；显式 --retry-review 可复核重启。recover 仅归档确认已退出的本项目锁，父或已记录子进程组存活则拒绝，不启动模型。

## PL-016 外部阻塞延期

队列任务可显式声明 defer: {reason, feedback}，feedback 必须对应配置 feedbackDir 中真实的 Inner-box ID 文件。延期是冻结输入，需维护者显式接受；它从 next 选择中排除，但不增加 completed，不删除原探针，也不解锁产品发布。status/audit 单独列出延期任务及反馈状态；队列可执行项耗尽仍以 deferred_tasks 阻塞结束。verify --task 可重测有探针的延期项，取消延期需要修改队列并重新冻结。后续仅排不依赖延期能力的研发切片；当前没有自动依赖推理。

## PL-017 完整页面与占位验收

来源侧栏逐项索引（含折叠组、子项、稳定顺序）：navigation-source-index.json。每个新包需建立导航契约，所有来源入口必须有实际页面资源、共享对象别名、平台内置Dashboard或明确只读占位；禁止伪造业务事实，禁止将占位计为产品通过。当前购买/库存制品已通过 scripts/package-navigation.mjs 比较固定源码与 pkg build 输出；每次关联任务验收前执行冻结的导航门禁，并绑定回执。实际折叠和无对象静态页面缺口关联 IB-ERP-0004；平面组与占位不是浏览器完成。

IR 试验 scripts/package-ir.mjs：结构化采购申请 IR 输出到独立预览目录，不覆盖 packages，支持字段、状态、权限、约束和简单转换动作，保留未解析项。尚未将 IR 迁移为正式权威；现行手写 YAML 仍为权威。

## PL-018 完整导航骨架

固定 ERPNext 来源12个侧栏（其中 portal 为空），11个非空模块全部通过制品逐项验收：276来源入口+45组=321条；另保留28补充业务入口和用户截图4个额外入口。235个占位含截图3项，不计业务完成。已存在的 CRM、资产、项目、客服保留原对象/动作/仪表盘/设置角色与原设置页，候选版本增加一位 patch，stage test；新增财务、销售、制造、质量、ERP设置同为 test。折叠与独立静态页面依赖 IB-ERP-0004，未做浏览器/全量安装/升级验收，不发布。freeze 从固定源重新核对侧栏文件及条目并拒绝缺失合同；所有11份导航合同纳入冻结门禁。20/20 Loop+IR+navigation专项回归通过。

## PL-019 细粒度字段与操作覆盖

采购主线11个来源对象及明细建立逐项研究矩阵：714条字段声明（含226条布局声明）、187处直接操作/校验候选、48条来源权限记录。候选字段、共享权威、部分实现、未映射、布局未落实分开。直接候选的源码行及字段完整性由 scripts/package-field-audit.mjs 在冻结时从固定 Git 源重新校验；不代表继承控制器、动态操作、语义或浏览器完整。新增18字段已通过22步真实独立探针。W2-001 原41步审批负例失败保留，关联 IB-ERP-0007，显式延期；W2-002 独立验证新增字段。

## PL-020 五批采购研发与逐项处置

采购剩余研发分五批，见 purchasing-five-batches.json。B1 供应商及分类：85条字段声明、19处本地操作候选、23条来源权限全部记录处置，补充动态/间接操作10项。新增3字段和3受控动作，唯一性、默认类型、分类父子、末级校验、联系人归属与准入专项38/38通过。保留35未映射和31布局项；B1仅候选可实现切片通过，不代表完整ERPNext等价，财务及跨包能力延至B5，浏览器/升级/管理员绕过未验收。已复核批次逐字段 traits、说明、操作处置和权限源信息为冻结门禁。W2-001继续延期，不降低审批条件。

## PL-021 交付门禁与B2候选

真实交付审计见 docs/erpnext/delivery-audit.json；修复五个候选包 manifest 行式格式，layout通过。独立干净固定提交pkg构建通过，B1 38/38，B2草稿26/26。全库catalog仍失败于call翻译与旧pin冲突；已有较新平台提交修订，不擅改平台或call。CI远程旧成功不能替代当前候选，未提交、推送、发布。Loop 加入 package layout 门禁并冻结 platform.lock、CI workflow、发布脚本；交付验收与候选业务验收分开。B2保留单项旧路径，新增多行草稿及有效行数，草稿明细可修订/作废、提交后退回；多行审批保守拒绝，换算与履约未完成。

## PL-022 研究元数据与业务验收解耦

批次说明与字段研究矩阵仍属于冻结输入，变更需显式 freeze --accept-changes，字段审计仍运行；仅对业务任务的回执签名排除这两类描述性文件，避免单纯研究记录变化导致已通过运行门禁被重复执行。执行器、探针、制品、工具链、环境及全包树仍参与签名；研究任务和全局门禁仍保守失效，历史已经清空的完成记录不恢复。新增专项测试验证冻结、回执复用及真实模型修改重新验收，23/23综合回归通过。

## PL-023 批量包规格脚手架与产品导航分离

`scripts/package-scaffold.mjs` 支持以单份规格批量生成主子表、动作、菜单及双语词条，编译期强制执行 6 条 DSL 防呆规则；`scripts/package-navigation.mjs` 支持 `navigationMode: implemented-only`，保留完整来源覆盖条目但不在应用侧栏暴露未实现占位。

## PL-024 十条防呆铁律与上游防失真对账

`scripts/package-scaffold.mjs inspect` 从固定上游提交提取 DocType 结构指纹（可提交状态机、树层级、子表明细与控制器钩子），配合规格 `sourceAnchor` 与 10 条编译期 DSL 门禁防止简化失真与语法返工。
- 导航契约支持 `workspace`（映射应用原生 `dashboard`）与 `platform-native`（标记平台内核能力边界并附原因）两类分级确权模式（`PL-025`）。
- `package-loop.mjs backlog` 实时分类盘点剩余契约待定项，`package-loop.mjs wave` 一键串联 `scaffold lint`、导航契约、目录同步、可复现哈希、6 套注册跨包联调（支持 `--rebaseline-inflight` 自动校准在途变更号）与 `freeze`，且默认自动解析 `platform.lock` 工具链（`PL-026`）。
- `package-loop.mjs profile` 输出跨包 `e2eSuites` 实测/配置双轨耗时画像（支持 `--harvest-logs` 从历史日志提取安装与步数并做 EMA 自适应平滑）及 FFD+LPT 耗时预算分批计划；`wave` 支持内容寻址 E2E 回执复用（`e2e:<id>`）、`--wave-budget-seconds <sec|auto>` 有界断点续跑（未跑完批次自动暂缓 `freeze` 并返回 `status: "partial"`）与 `--batch <k>/<n>` 无状态均匀分片（`PL-027`）。
