# portal 设计

一句话定位：在同一个工作区里用结构化记录维护多页面企业官网与内外同源知识库，经双人审核后即时刷新同源公开站点，无需外挂独立 CMS 或静态文档站。

## 六词映射

- 状态：内容对象（`site`、`asset`、`page`、`section`、`docspace`、`article`）统一采用 `draft` 草稿、`review` 待审核、`active` 已发布、`withdrawn` 已下线；咨询单（`inquiry`）采用 `received` 待跟进、`triaged` 跟进中、`converted` 已转线索。
- 字典：无硬编码外部站点表；导航项（`navitem`）与文档分组（`docspace`）按 `sortorder` / `position` 在设置与知识库分组中直接编排。
- 动作：`submitreview` 提交审核（记录 `submittedby: me()`）、`activate` 审核发布（守卫 `submittedby != me()` 强制双人复核并记录 `reviewedby: me()`）、`withdraw` 一键撤回下线；咨询单提供 `triage` 认领跟进、`qualify` 转入 `lead.intake/1#ingest` 与 `recordlead` 回写下游记录。
- 派生：公开投影仅读取 `state = 'active'` 的站点、页面、区块、素材及 `visibility = 'public'` 的知识库文章；未激活草稿、撤回记录与内部手册对匿名访客及公开问答零暴露。
- 角色：`editor` 内容编辑（起草、修改、提交审核、跟进咨询）与 `publisher` 发布审核员（审核激活、下线撤回、归档与站点全局配置）。
- 注意力：仪表盘聚合已发布页面数、公开文章数、内部手册数与待跟进咨询单，跟进分布与内容可见范围一目了然。

## 跨包解耦与演示种子

- 通过 `lead.intake/1` 可选能力契约与 CRM 解耦：未安装 CRM 时，`portal` 独立完成咨询收集与跟进；绑定 CRM 后通过延迟契约转线索并回写多态引用。
- `seed.yaml` 预置完整的中英双语多页面企业官网（总览、产品底座、业务套件、AI 协作、安全与部署）及公开知识库示例，所有外链与演示身份均采用平台站内相对路径与 `.example` 域名，支持一键清理演示数据。

## 许可

原创设计（`relation: original`），Apache-2.0。
