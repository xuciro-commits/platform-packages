# Changelog

## 0.1.0

- 首发版本：提供本企业与集团成员法人主体（`corporate.entity`）、股东与出资明细（`corporate.shareholder`）、不可变工商变更台账（`corporate.amendment`）、行政证照与备案资质（`corporate.credential`）以及商标、软著、专利与域名产权台账（`corporate.ip`）。
- 归入主数据层（`surface: master-data`），仅向下依赖 `geo`，与往来单位（`party`）和对外多品牌门户（`portal`）正交解耦。
- 包工程治理：`corporate.entity`、`corporate.credential` 与 `corporate.ip` 显式声明 `export: true` 作为跨应用公共锚点；股东出资（`corporate.shareholder`）与工商变更记录（`corporate.amendment`）保持包内私有。
