---
title: "Object.is：SameValue与集合相等"
description: "Object.is：SameValue与集合相等的执行机制、反例与工程边界。"
track: es6
stage: 09-对象函数与类进阶
order: 57
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.is
---

# Object.is：SameValue与集合相等

**标准范围：ES2015。** 实验使用 Node.js 24，保存为独立 .mjs 文件。

## 相等有多套规则
前置是负零、NaN与Set。Object.is按SameValue规则比较：NaN与自身相同，正零和负零不同；对象仍按引用身份，不按字段内容。它没有把JavaScript所有比较统一成一种更高级方法，只为特定算法提供明确语义。

严格等于会合并正负零且认为NaN不等于自身，Map与Set采用的集合相等又将NaN合并并合并正负零。响应式更新、缓存键和业务去重可能选择不同规则，先写清要判断的是数值、对象身份还是领域实体。

## 完整实验
保存 equality.mjs，执行：
```js
import assert from 'node:assert/strict'
assert.equal(Object.is(NaN, NaN), true)
assert.equal(Object.is(0, -0), false)
assert.equal(0 === -0, true)
assert.equal(new Set([0, -0, NaN, NaN]).size, 2)
assert.equal(Object.is({ id: 1 }, { id: 1 }), false)
const shared = { id: 1 }
assert.equal(Object.is(shared, shared), true)
console.log('comparison rules are explicit: passed')
```
预期通过。两个字段相同的新对象不会相等，JSON.stringify后文本相同也不是通用深比较：键顺序、循环、undefined、Symbol和原型都可能影响或丢失信息。

## 使用边界

| 比较位置 | NaN与自身 | 正零与负零 | 两个同字段新对象 |
| --- | --- | --- | --- |
| 严格等于 | 不同 | 相同 | 不同 |
| Object.is | 相同 | 不同 | 不同 |
| Map/Set成员规则 | 相同 | 相同 | 不同 |

这张表是规则对照，不是深比较实现。比较对象时所有行仍看身份，因而业务实体还需稳定ID和revision；将两份记录按ID认定同一实体后，字段是否过期仍需要版本判断。
Object.is适合判断同值更新和特殊数值，但若业务将正负零都视为同数量，可以先规范化。深度比较还需定义日期、Map、Set、循环引用和函数的规则，不能简单递归所有可枚举属性就声称适合所有对象。

用实体ID判断同一笔记，也不代表两份快照内容相同；版本和字段比较负责另一层。缓存若按对象身份，在每次JSON解析后会持续未命中；若按ID，又要处理版本变化。比较策略会影响正确性与保留内存，需随数据生命周期设计。

## 验收
为测量值、缓存输入和笔记实体分别选择规则，用NaN、负零、同ID不同版本和新对象测试。说明Object.is解决了哪一个问题，以及为什么它不是深比较工具。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：Array.from：迭代输入、类数组与物化预算](../08-数值与数组进阶/56-Array-from与物化预算.md) · [下一课：Object.assign：读取、写入与浅复制](./58-Object-assign与赋值副作用.md)

