---
title: "Object.assign：读取、写入与浅复制"
description: "Object.assign：读取、写入与浅复制的执行机制、反例与工程边界。"
track: es6
stage: 09-对象函数与类进阶
order: 58
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/fundamental-objects.html#sec-object.assign
---

# Object.assign：读取、写入与浅复制

<MechanismDiagram id="es6-object-copy-mechanism" title="对象复制：取键、读取与目标写入" />

**读图：** 先按自有、可枚举和键类型选范围，再读取值；读取访问器可能执行代码。assign对既有目标赋值，可能触发setter，spread则创建数据属性；保留getter结构需使用描述符复制。无论选择哪条路径，嵌套引用、原型和内建内部槽都要另行定义。

**标准范围：ES2015。** 实验使用 Node.js 24，保存为独立 .mjs 文件。

## 拷贝的是属性值
前置是getter/setter和对象身份。Object.assign从来源读取自有可枚举字符串与Symbol属性，依次写到目标，再返回目标。它不保留来源访问器描述符，不复制原型，也不克隆嵌套对象。来源getter和目标setter可能执行，所以“复制数据”本身可以有副作用或失败。

多个来源按顺序覆盖同名字段，前面已经写入的属性不会因后面抛错自动回滚。把未知对象直接assign到配置或实体，会让额外字段和危险键进入目标；输入应先解析再构造允许字段。

## 完整实验
保存 assign.mjs，执行：
```js
import assert from 'node:assert/strict'
let reads = 0
const source = { get value() { reads += 1; return 3 }, nested: { count: 1 } }
const writes = []
const target = { set value(value) { writes.push(value) } }
assert.equal(Object.assign(target, source), target)
assert.deepEqual(writes, [3])
assert.equal(reads, 1)
target.nested.count = 2
assert.equal(source.nested.count, 2)
const copy = Object.assign({}, source)
assert.equal(Object.getOwnPropertyDescriptor(copy, 'value').get, undefined)
console.log('assignment is not descriptor cloning: passed')
```
预期通过。读取copy.value不会继续调用source的getter，它保存当时的数值；nested则仍指向同一对象。两种字段因值类型不同，复制后表现也不同。

## 配置合并的陷阱
assign只做浅覆盖，两个来源的nested对象不会递归合并；数组也按属性写入，不提供统一列表合并政策。深合并需要定义数组是替换、拼接还是按ID更新，不能随意递归就认定业务正确。

JSON里的__proto__键经过某些目标setter路径可能改变目标原型，因此未知字典不要盲拷到普通配置对象。使用白名单投影、合适Map或无原型字典，并针对协议测试；对象spread在目标写入语义上又有不同，后课单独对照。

## 练习验收
构造来源getter抛错的案例，观察此前目标字段已写入；再实现只采纳title与limit的投影器。验收分别解释浅复制、覆盖、访问器和部分提交，不称assign为事务或任意深拷贝。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：Object.is：SameValue与集合相等](./57-Object-is与相等语义.md) · [下一课：属性描述符：值、访问器与复制策略](./59-属性描述符与访问器.md)

