---
title: Map 与键身份
description: 从对象模型、可运行例子和工程边界理解Map 与键身份。
---

# Map 与键身份

<MechanismDiagram id="es6-collection-selection" title="集合选型：可枚举强集合与对象弱关联" />

**读图：** 上下两组是独立选择入口，上组需要枚举、计数或通用成员，选强引用集合；下组只给已知对象附加关联，不需要完整清单，才考虑弱集合。每组再按是否保存关联值分为 Map 类或 Set 类。箭头表达需求选择，不表示四个集合相互转换，也不表示弱集合会按固定时间自动清空。

## 任意键与插入顺序

Map 是键值集合，键可以是对象、函数和原始值。对象键按身份比较，两个内容一样的新对象仍是不同键。普通对象把属性键转成字符串或使用 Symbol，无法直接表达所有 Map 语义。需要按实体对象关联状态时，Map 比隐式字符串化更清楚。

```js
const owner = { id: 1 }
const map = new Map([[owner, '原对象'], ['owner', '文本键']])
console.log(map.get(owner), map.get({ id: 1 }))
map.set(NaN, '不可用数字')
console.log(map.get(NaN), map.size)
for (const [key, value] of map) console.log(typeof key, value)
map.delete(owner)
console.log(map.has(owner))
```

相同对象引用能取值，新建对象不能；NaN 可以作为稳定键查到自身。Map 使用适合键集合的相等规则，零与负零视为同键。遍历按规定的插入顺序，更新已有键不会自动变成最后插入的新键，若业务需要最近使用顺序应显式设计。

## 生命周期与内存

Map 强引用键和值，只要 Map 仍可达，条目通常也可达。把请求对象持续放进全局 Map 而不删除，会保留整个请求图，造成泄漏。WeakMap 是另一种选择，但没有可枚举列表和 size，不能不顾需求直接替换。

用于缓存时要有容量、TTL 或显式删除。语言内建 Map 没有自动过期和跨进程共享，不能把它等同 Redis。多个 Node worker 各自的 Map 也不是同一份数据，需要消息或外部存储协调。

## JSON 与数据模型

JSON.stringify(new Map(...)) 不会按直觉保存条目。可将受控键值转换成 entries 数组，再恢复验证；对象键身份跨 JSON 无法直接保留，因此持久化通常选择稳定业务字符串 ID。序列化设计应该围绕协议，而不是事后猜原始对象。

库存项目用 SKU 字符串作键，拒绝重复 SKU，再返回平坦记录副本。这样 Map 负责查找与顺序，输入解析负责正确字段，adjust 负责业务不变量，各层职责明确。

## 缺失键与空值不能混为一谈

`get` 返回 `undefined` 有两种原因：键不存在，或者键存在且存的值就是 `undefined`。缓存“已查询但无结果”时尤其需要区分，否则每次都会重复发起查询。用 `has` 先确认是否命中，再根据值判断业务结果，或在协议里明确约定空结果标记。

```js
const cache = new Map([['A', undefined], ['B', 2]])
console.log(cache.get('A'), cache.has('A'), cache.has('C'))
cache.set('A', 1)
console.log(Array.from(cache.keys()))
cache.delete('A')
cache.set('A', 3)
console.log(Array.from(cache.keys()))
```

保存为 `map-order.mjs` 运行，第一行是 `undefined true false`，更新键后顺序仍为 A、B，删除再插入则变为 B、A。由此能构造最小的最近使用缓存：命中时显式删后再设，超过容量再淘汰最早键。但真实缓存还要考虑值的大小、过期和并发请求合并，顺序操作本身不提供这些策略。

规范要求 Map 平均访问时间随集合规模呈次线性增长，并不承诺具体引擎永远用某种哈希表，也不保证每次操作都是固定耗时。对于实体映射，应先选择稳定键：JSON 每次解析出的对象都是新身份，用对象引用作跨请求缓存键会连续未命中；选择业务 ID 才符合需求。数据结构正确仍需要键设计正确。

Map 迭代不是启动时自动冻结的条目列表。遍历过程中新增条目可能被后续访问，删除尚未访问的条目则可能使其被跳过。若每访问一项就删除并重新插入同键，甚至可能不断制造新的末尾条目，使循环无法按预想结束。需要固定批次时可先用 `Array.from(map.entries())` 保存条目列表，但其中对象值仍共享引用。测试批处理应包含循环内更新与外部回调修改，确保终止条件不依赖集合恰好保持不变。

## 练习与验收

比较字符串键、两个相同结构对象键、NaN 与零；观察更新、删除再插入的顺序。写一个有界 Map 缓存并测试淘汰与清理。验收解释键身份、相等规则、强引用、序列化和多进程范围，不能只会 set/get。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：Symbol](./14-Symbol.md) · [下一课：Set](./16-Set.md)

