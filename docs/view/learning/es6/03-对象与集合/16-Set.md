---
title: Set 与去重语义
description: 从对象模型、可运行例子和工程边界理解Set 与去重语义。
---

# Set 与去重语义

<MechanismDiagram id="es6-collection-selection" title="集合选型：可枚举强集合与对象弱关联" />

**读图：** 上下两组是独立选择入口，上组需要枚举、计数或通用成员，选强引用集合；下组只给已知对象附加关联，不需要完整清单，才考虑弱集合。每组再按是否保存关联值分为 Map 类或 Set 类。箭头表达需求选择，不表示四个集合相互转换，也不表示弱集合会按固定时间自动清空。

## 去重取决于成员身份

Set 保存唯一成员，支持 add、has、delete 和遍历。它适合受控标签去重、已访问节点记录和成员关系判断。与 Map 一样，对象按引用身份比较，不会自动深比较字段，因此 new Set([{id:1},{id:1}]) 仍可能有两项。

```js
const tags = new Set(['node', 'es6', 'node'])
console.log(tags.size, Array.from(tags))
const first = { id: 1 }
const objects = new Set([first, first, { id: 1 }])
console.log(objects.size)
const left = new Set([1, 2, 3])
const right = new Set([2, 3, 4])
console.log(Array.from(left).filter(value => right.has(value)))
```

输出两个标签、对象集合大小二和交集二三。这个交集写法使用 ES2015 能力，现代 Set 新增的 intersection 等方法属于后续标准，不能反过来说原始 ES6 就有。明确版本对阅读旧环境代码很重要。

## 顺序、规范化与业务口径

Set 遍历有插入顺序，但它不是自动排序集合。标签大小写、前后空格和 Unicode 规范化会影响是否相等；应先根据业务规则规范化，再去重。不能随意把所有标识转小写，例如某些区分大小写的外部 ID 会因此碰撞。

同一用户的不同设备是否算一个访客，也不是 Set 决定的。你选择 userId 还是 deviceId 作成员，已经定义统计口径。数据结构解决集合操作，身份、权限和统计定义仍由应用负责。

## 内存与共享

Set 强引用成员，全局去重集合如果永不清理会持续增长。记录本次遍历 visited 时，局部 Set 生命周期清楚；跨月保留全部请求 ID 则要有保留期和容量预算。需要弱关联对象可看 WeakSet，但它不能枚举，无法用来生成完整报表。

Set 同样不能直接 JSON 保存成员；对原始值集合可转数组，恢复后再验证。对对象集合保存 JSON 会创建新身份，后续 has(oldObject) 不成立。持久集合通常使用稳定实体 ID，避免对象身份跨进程错觉。

## 给“保留第一条”一个明确实现

按字段去重时，应把业务键与要保留的记录分开。Set 负责记录哪些键已经出现，结果数组负责保持首次命中的记录顺序；若需求改成保留最后一条，更新策略也应随之变化，不能仍沿用同一段去重代码而只改函数名。

```js
function firstById(records) {
  const seen = new Set()
  return records.filter(record => {
    if (seen.has(record.id)) return false
    seen.add(record.id)
    return true
  })
}
const records = [{ id: 'A', value: 1 }, { id: 'A', value: 2 }, { id: 'B', value: 3 }]
console.log(firstById(records).map(record => record.value))
console.log(new Set([NaN, NaN, 0, -0]).size)
```

运行 `node unique-records.mjs` 得到 `[1,3]` 和 `2`。Set 的成员规则将 NaN 视为相同成员，零与负零也合并；但字符串 `'1'` 与数值一不同。因此如果 ID 协议混用文本和数字，语言不会自动替你统一。输入规范化需要在去重前完成，并测试规范化是否制造业务上不允许的碰撞。

本例还保留原记录引用，返回数组不是隔离后的数据快照。调用者修改结果里的对象也会影响输入数组中的同一对象，只有外层列表经过筛选。验收去重函数时应同时检查保留策略、输出顺序、键类型、输入是否被修改，以及对象引用是否共享，而不只断言结果长度变少。

集合代数同样需要明确比较口径。上面的交集按成员相等规则工作，对两个分别解析的对象列表，即使双方含相同 ID，也不会自动匹配。可以先把右侧业务 ID 建成 Set，再用左侧记录的 ID 查询；这样输出保留左侧记录及顺序。差集也可用相反判断实现。ES2015 中这些流程需要组合已有操作，不能直接调用后来才增加的方法，再把现代运行时成功执行当作原始版本兼容证据。

## 练习与验收

为标签规范化、对象按 id 去重、图遍历 visited 各写一个函数，明确重复时保留第一项还是最后一项。再测试空值、NaN 与相同结构对象。验收区分语言相等规则与业务去重规则，不把 [...new Set(values)] 当成任意复杂数据的完整去重方案。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：Map](./15-Map.md) · [下一课：WeakMap](./17-WeakMap.md)

