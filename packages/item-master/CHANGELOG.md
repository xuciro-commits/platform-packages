# Changelog

## 0.1.5

- 新增跨应用共享仓库主数据（`item.warehouse`）与物料单位换算子表（`item.uom`），新建物料自动生成基本单位换算行，支持按物料定义多包装单位与换算系数。

## 0.1.4

- 补齐星河智造全场景中文企业种子数据，覆盖包内全部可创建与台账对象（每类 >= 10 条）及完整生命周期状态。

## 0.1.3

- Add cleanable `seed.yaml` demo item category, brand, and shared items, and document `crm.product` item identity alignment (`UNK-W1-001`).
- Add marketplace `assets/cover.avif` and promote package listing stage to `preview`.

## 0.1.2

- 在物料分类新增计价方法（移动加权平均 / 先进先出），在物料主数据新增安全库存与提前期字段。

## 0.1.0

- Experimental item identity, unique code, base unit reference and lifecycle actions.

## 0.1.1

- 独立分类、品牌、枚举属性、选项、规格关联；普通角色创建后不可修改，未实现数值规格、变体和受控修订。25步候选探针通过。
