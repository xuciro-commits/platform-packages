# portal

应用包：企业多页面产品官网、交互式工作台能力展窗、亮暗双模视觉素材库、官网咨询留资，以及内外同源的一体化知识库。

- 站点与页面编排（`portal.site`、`portal.navitem`、`portal.page`、`portal.section`、`portal.sectionitem`、`portal.asset`）：按结构化区块版式（首屏与核心指标、交互工作台展窗、特性网格、能力页签、代码与变更对照、横向对比表、部署版本、客户成效、常见问题与更新日志）装配多页面公开官网，支持亮暗双模矢量图与中英亮暗四象限实景截图。
- 同源知识库（`portal.docspace`、`portal.article`）：一套知识库同时服务内部团队手册（`visibility: internal`）与对外公开文档（`visibility: public`）；公开激活文章同步驱动无边框 Markdown 文档中心、站点地图、`/llms.txt` 与公开 AI 问答检索。
- 双人复核发布：站点、页面、区块、素材与知识库文章均受 `draft → review → active / withdrawn` 状态机保护，`activate` 强制非起草人复核通过方可对外生效。
- 官网咨询留资（`portal.inquiry`）：访客提交的预约演示与私有化咨询幂等落入工作区收件箱，支持团队认领跟进，并在绑定 `lead.intake/1` 后转入下游 CRM 线索。
- 依赖 `lead-contract`（可选线索接入契约）。设计说明见 [DESIGN](DESIGN.md)。
