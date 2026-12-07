---
title: "entries与fromEntries：数据对与对象投影"
description: "entries与fromEntries：数据对与对象投影的执行机制、反例与工程边界。"
track: es6
stage: 09-对象函数与类进阶
order: 61
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.fromentries
---

# entries与fromEntries：数据对与对象投影

<MechanismDiagram id="es6-object-copy-mechanism" title="对象复制：取键、读取与目标写入" />

**读图：** 先按自有、可枚举和键类型选范围，再读取值；读取访问器可能执行代码。assign对既有目标赋值，可能触发setter，spread则创建数据属性；保留getter结构需使用描述符复制。无论选择哪条路径，嵌套引用、原型和内建内部槽都要另行定义。

**标准范围：entries ES2017 / fromEntries ES2019。** 实验使用 Node.js 24，保存为独立 .mjs 文件。

## 可逆只在有限条件下成立
前置是键枚举与Map。Object.entries取得自有可枚举字符串键值对，不包含Symbol；fromEntries消费键值对迭代器构造普通对象，键会转换成属性键，重复键由后项覆盖。把对象转entries再还原，不会保留原型、描述符、不可枚举字段或访问器行为。

Map支持对象键，对象属性则主要是字符串与Symbol。fromEntries把对象键转成字符串，两个不同对象可能碰到同一个属性名，导致丢失。选择线上协议时使用稳定文本键，别期待属性对象保留任意Map身份。

## 完整实验
保存 pairs.mjs，执行：
```js
import assert from 'node:assert/strict'
const symbol = Symbol('tag')
const source = { visible: 1, [symbol]: 2 }
assert.deepEqual(Object.entries(source), [['visible', 1]])
const projected = Object.fromEntries([['a', 1], ['a', 2], [symbol, 3]])
assert.equal(projected.a, 2)
assert.equal(projected[symbol], 3)
const collision = Object.fromEntries([[{}, 1], [{}, 2]])
assert.equal(Object.keys(collision).length, 1)
assert.equal(collision['[object Object]'], 2)
console.log('entry conversion has an explicit key domain: passed')
```
预期通过。entries缺Symbol与fromEntries能接受Symbol并不矛盾，两个函数分别遵循自己的输入输出规则。

## 常见工程用法
过滤配置可先entries/filter再fromEntries，但筛选必须是允许列表，不应仅删除几个秘密字段。未来新增敏感字段时，黑名单可能漏掉。getter在entries取值时已执行，返回数据还可能共享嵌套引用；投影不自动深克隆或授权。

从表单多值条目构造对象时，重复字段也会覆盖。标签、多选和攻击者重复提交需要getAll或显式拒绝策略，不能让fromEntries静默替你决定取最后值。巨大迭代来源同样需要预算，它会完整消费并分配结果。

## 练习验收
实现配置投影，只接受已知文本键并拒绝重复键；比较Map往返与普通对象往返丢失什么。验收覆盖Symbol、访问器、对象键碰撞和重复表单字段，不把两个函数称为通用无损序列化。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：属性遍历：所有权、可枚举性和顺序](./60-属性遍历与键顺序.md) · [下一课：原型：查找链、空字典与不变量](./62-原型操作与字典.md)

