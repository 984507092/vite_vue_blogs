---
title: "对象rest与spread：字段采集和新属性"
description: "对象rest与spread：字段采集和新属性的执行机制、反例与工程边界。"
track: es6
stage: 09-对象函数与类进阶
order: 63
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/ecmascript-language-expressions.html#sec-object-initializer
---

# 对象rest与spread：字段采集和新属性

<MechanismDiagram id="es6-object-copy-mechanism" title="对象复制：取键、读取与目标写入" />

**读图：** 先按自有、可枚举和键类型选范围，再读取值；读取访问器可能执行代码。assign对既有目标赋值，可能触发setter，spread则创建数据属性；保留getter结构需使用描述符复制。无论选择哪条路径，嵌套引用、原型和内建内部槽都要另行定义。

**标准范围：ES2018。** 实验使用 Node.js 24，保存为独立 .mjs 文件。

## 与数组展开使用不同协议
前置是解构和Object.assign。对象spread采集来源自有可枚举属性并在新目标创建数据属性，对象rest从未被模式取走的符合条件属性构造剩余对象。它们不是消费Symbol.iterator，所以普通对象可展开，而数组展开要求可迭代协议。

两者都是浅层处理，读取来源getter可能产生副作用。与assign向既有目标写入不同，spread在新对象上创建属性，不会以同样方式触发目标原型setter。这个差异不能简化成“spread是assign完全语法糖”。

## 完整实验
保存 object-spread.mjs，执行：
```js
import assert from 'node:assert/strict'
const source = Object.create({ inherited: 1 })
source.id = 'A'
source.nested = { value: 1 }
const { id: alias, ...rest } = source
assert.equal(alias, 'A')
assert.equal('inherited' in rest, false)
assert.equal(Object.hasOwn(rest, 'nested'), true)
rest.nested.value = 2
assert.equal(source.nested.value, 2)
const parsed = JSON.parse('{"__proto__":{"polluted":true}}')
const copy = { ...parsed }
assert.equal(Object.getPrototypeOf(copy), Object.prototype)
assert.equal(Object.hasOwn(copy, '__proto__'), true)
console.log('copying creates own data properties: passed')
```
预期通过。这个测试只说明该次spread处理__proto__的目标创建语义，不意味着剩余对象已经过安全字段验证。

## 白名单与黑名单
从请求体写 `const { owner, ...fields } = input` 只是移除一个字段，新加入的内部字段仍会进入fields。权限或配置入口更适合显式读取允许字段并验证类型，不能把rest当通用“清理恶意数据”工具。对象有原型和getter时，解构本身也可能执行代码。

重置配置时spread只覆盖同名值，嵌套对象不会递归合并。默认项在前、用户项在后意味着用户覆盖；顺序反过来就不同。应按字段定义是否可覆盖，避免一个便利表达式越过业务规则。

## 练习验收
比较assign目标setter与spread新属性，记录调用次数；实现严格分页输入投影，不让owner、prototype或未知字段进入结果。验收涵盖覆盖顺序、Symbol、嵌套引用和字段允许列表。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：原型：查找链、空字典与不变量](./62-原型操作与字典.md) · [下一课：可选链：短路范围与调用接收者](./64-可选链.md)

