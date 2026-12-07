---
title: "Map：任意键、顺序与查询语义"
description: "使用任意键与插入顺序，区分缺失、undefined、对象身份和序列化后的查询。"
track: javascript
stage: 02-作用域与对象
order: 25
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
---

# Map：任意键、顺序与查询语义

<MechanismDiagram id="es6-collection-selection" title="集合选型：可枚举强集合与对象弱关联" />

**读图：** 上下两组是独立选择入口，上组需要枚举、计数或通用成员，选强引用集合；下组只给已知对象附加关联，不需要完整清单，才考虑弱集合。每组再按是否保存关联值分为 Map 类或 Set 类。箭头表达需求选择，不表示四个集合相互转换，也不表示弱集合会按固定时间自动清空。

普通对象可以存键值，为什么还要Map？当键是对象、需要稳定插入顺序、频繁增删或不想混入原型属性时，Map更贴合集合语义。前置是对象身份，本课独立理解键比较与缺失判断。

## 键不必转字符串

Map键可以是任意值，对象键按身份区分，不因内容相同就合并。NaN等键使用集合规定的比较语义，和严格相等有细节差异。get返回undefined时，可能键不存在，也可能值就是undefined，使用has区分。

size是条目数量，不是对象keys长度；set返回Map便于链式调用，delete表示删除结果，clear清空。遍历按插入顺序，更新已有键通常不等于重新插入排序。业务需要排序时显式转换排序。

## 完整实验

保存map.mjs，运行node map.mjs：

```js
const first = { id: 1 };
const second = { id: 1 };
const cache = new Map();
cache.set(first, 'A').set(second, 'B').set('missing-value', undefined);
console.log(cache.size, cache.get(first), cache.get({ id: 1 }));
console.log(cache.has('missing-value'), cache.has('absent'));
cache.set(NaN, 'not-a-number');
console.log(cache.get(NaN));
console.log([...cache.keys()].length);
```

预期三、A、undefined；存在与不存在可区分；NaN键能取回。对象字面量每次创建新身份，不能拿相同id的新对象查询旧对象键，除非业务用id字符串作键。

## 实际索引与缓存

数组里反复find可能造成重复扫描，建立id到对象的Map可降低查询成本，但要同步更新删除。缓存也必须有容量和失效策略，Map强引用键和值，不会因外部对象丢弃就自动清理；WeakMap适合另一类生命周期，后面单独讲。

JSON.stringify(Map)不会自动得到所有条目，需要明确序列化为entries或业务记录；对象键序列化后身份不可自然恢复。跨网络数据通常用稳定id，而非对象身份。

## 选择与误区

固定字段记录仍用普通对象更清楚，Map不是所有对象的替代。不要用map[key]=value误当set，那只是给Map对象加普通属性，不参与size和get。遍历中修改会有具体规则，事件分发等需要可预测本轮时可先快照。

Map的平均查询性能由实现提供，不能把所有操作绝对称常数且不看规模。算法设计仍要测内存、迭代和序列化开销；不要为几项配置增加复杂索引。

## 索引同步与业务id

Map以id字符串作键适合查找，但数组和Map两份状态若分别更新可能不同步。选择一个数据源或集中更新，测试删除与重复id策略。对象键适合实例元数据，跨网络则用稳定id，不能指望反序列化对象保持原身份。

缓存Map强持有数据，必须容量和失效；模块级永久Map可能让用户资料跨任务残留。权限与版本进入键或分区，不把相同URL所有用户共享。Map结构本身没有租户隔离。

## 序列化

entries可转数组再JSON，但对象键与特殊值仍需明确编码。恢复后验证类型和数量，不把JSON解析成功当Map内容安全。


## 缓存与索引区别

索引为了按键快速访问当前数据，缓存为了复用可重算结果，二者失效方式不同。仓库Map删除即数据删除，缓存Map淘汰则可重新计算；混在一起容易误删业务。明确所有权和持久化，模块内Map不是数据库。

get返回undefined需has区分，重复键更新策略与插入顺序测试。外部id限制长度和数量，避免无限增长；Map不会自动验证键是否合法用户。


## 序列化会改变键的含义

Map 不是 JSON 原生数据类型，直接 JSON.stringify 通常得不到期望的键值项。可显式转成条目数组再序列化，但对象键经过解析会变成新对象身份，原来的外部对象不能直接查到新 Map 中的值。跨进程传递通常使用稳定字符串标识，而不是指望内存引用保留。

数值一与字符串一在 Map 里是不同键，归一化策略必须在边界统一。undefined 既可能表示不存在，也可能是真实保存值，需要 has 区分。缓存排查时记录键的类型和身份，往往比只打印相似的对象内容更有效。

## 练习与验收

实现按id更新与删除的笔记索引，测试重复id策略、undefined值和对象键。验收区分身份与业务id，说明缓存为何会持有对象、何时需淘汰。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map) · [阶段](./index) · [路线](../index)。

[上一课：解构：绑定选择、默认值与剩余属性](./24-解构与展开.md) · [下一课：Set：唯一值与集合运算](./26-Set集合去重.md)

