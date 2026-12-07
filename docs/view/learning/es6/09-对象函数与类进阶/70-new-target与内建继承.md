---
title: "new.target与内建继承：构造身份和派生结果"
description: "new.target与内建继承：构造身份和派生结果的执行机制、反例与工程边界。"
track: es6
stage: 09-对象函数与类进阶
order: 70
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/#sec-getnewtarget
---

# new.target与内建继承：构造身份和派生结果

<MechanismDiagram id="es6-class-definition-instance" title="Class：定义、构造和派生字段" />

**读图：** 左列先定义类并处理静态成员，再由构造调用建立实例；派生路径进入父构造后，子类字段尚未全部准备，所以父构造调用覆盖方法可能过早读取。右列表示实例字段完成后进入派生构造后续代码，私有品牌和真实构造语义不能靠修改原型补齐。

**标准范围：ES2015。** 实验使用 Node.js 24，保存为独立 .mjs 文件。

## 调用方式是构造信息
前置是extends与原型链。new.target在构造调用中表示最初被new调用的构造器，普通函数调用时通常为undefined。父构造器可以观察派生构造器，而不是总看到自己；这与this当前原型或constructor可变属性不同。

它可用于要求构造调用、抽象基类检查或转发构造信息，但不应充当权限凭证。Reflect.construct还能指定newTarget，库需要理解相应对象分配与原型选择，不能仅改prototype模拟完整构造。

## 完整实验
保存 new-target.mjs，运行：
```js
import assert from 'node:assert/strict'
class Base {
  constructor() { this.createdBy = new.target.name }
}
class Derived extends Base {}
assert.equal(new Derived().createdBy, 'Derived')
class Numbers extends Array {}
const values = new Numbers(1, 2, 3)
assert.equal(Array.isArray(values), true)
assert.equal(values.map(value => value * 2) instanceof Numbers, true)
assert.equal(Object.getPrototypeOf(Derived), Base)
console.log('construction and inherited result types: passed')
```
预期通过。Array内建继承依赖真正的构造语义，不是把普通对象原型设为Array.prototype就拥有数组行为。

## species与返回类型
某些内建方法通过构造相关协议选择结果类型，子类操作可能继续得到子类，也可通过相应Symbol.species规则控制。不是所有方法都采用同一协议，新复制式数组方法也有自身规则。为简单列表工具继承Array，可能额外引入意料外构造调用和返回类型，组合纯函数通常更清晰。

跨realm的instanceof也有身份限制；JSON恢复更不会自动得到原类方法与内部状态。外部数据先结构解析，再构造所需对象，不把instanceof当网络类型系统。

## 练习验收
让基类拒绝直接实例化但允许子类，并测试Reflect.construct的受控例子；再比较内建子类map结果与普通Array.from结果。验收说明构造身份、原型查找、内建内部语义和结果类型四个层次。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：类初始化：字段、静态块与继承顺序](./69-类字段与静态初始化.md) · [下一课：yield*：委派产出与结束值](../10-生成器异步与模块加载/71-yield委派.md)

