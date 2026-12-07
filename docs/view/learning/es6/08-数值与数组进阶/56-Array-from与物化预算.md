---
title: "Array.from：迭代输入、类数组与物化预算"
description: "Array.from：迭代输入、类数组与物化预算的执行机制、边界与可运行实验。"
track: es6
stage: 08-数值与数组进阶
order: 56
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/indexed-collections.html#sec-array.from
---

# Array.from：迭代输入、类数组与物化预算

<MechanismDiagram id="es6-array-lazy-materialization" title="数据管道：按需推进与全量物化" />

**读图：** 来源经过filter和map时可以逐项计算，take按消费数量请求下一项；没有命中时，少量输出也可能扫描很多输入。最后Array.from或展开会把所有产出装入结果数组，需要单独限制规模。提前结束沿游标链关闭来源，不表示底层外部副作用回滚。

<MechanismDiagram id="es6-pattern-iterator-close" title="数组解构：推进、跳项与关闭" />

**读图：** 从可迭代入口取得游标，每个位置推进一次；跳项只是不建立绑定，并不跳过next工作。满足有限模式后，按协议请求提前关闭，来源finally因此可能执行。rest则继续收集到结束，所以无限来源不能直接用它全量物化。

**标准范围：ES2015 / fromAsync ES2026。** 运行命令均使用 Node.js 24，代码独立保存为 .mjs。

## 转换前先识别输入协议
前置是Array.from基本用法。它可从iterable或类数组构造数组，并可边构造边映射；当同时存在迭代协议和length时，应依据实际采用的协议理解，不把两者数量混用。构造的是新外层数组，元素若为对象仍共享引用。

无界迭代器和巨大length都会带来风险。对未知输入先写资源契约，再决定是否使用便利API；Array.from会完整消费，不能用它再slice十条来限制一个无限来源。限制必须发生在消费过程。

## 有界消费器
保存 materialize.mjs，执行：
```js
import assert from 'node:assert/strict'
function takeBounded(iterable, maximum) {
  if (!Number.isSafeInteger(maximum) || maximum < 0) throw new RangeError('invalid maximum')
  const result = []
  for (const value of iterable) {
    if (result.length === maximum) throw new RangeError('too many items')
    result.push(value)
  }
  return result
}
function* values() { try { yield 1; yield 2; yield 3 } finally { console.log('closed') } }
assert.deepEqual(Array.from({ length: 2 }, (_, index) => index), [0, 1])
assert.throws(() => takeBounded(values(), 2), /too many/)
console.log('budget checked while consuming: passed')
```
预期先closed再passed。超界时循环抛错会走迭代器关闭协议；它限制输出条数，但单次next若阻塞或执行恶意代码，条数预算无法中断，需要更强执行边界。

## fromAsync的版本与语义
TC39完成列表将Array.fromAsync列为ES2026，不应因早期浏览器曾支持就标成ES2015或ES2024。它消费异步或可适配同步来源并按相应规则等待映射，不等于对所有任务并发执行。项目基线是否支持应显式检测，兼容实验可以直接用for-await-of构造有界结果。

同步Array.from遇到Promise元素不会自动完成异步聚合。异步来源还有取消、错误关闭与总截止时间问题，详见后面的异步迭代独立课；不要用一个fromAsync名词替代生命周期设计。

## 练习验收
分别构造含length的类数组、带自定义迭代器的对象和受控异步来源，说明使用哪套协议。验收覆盖超界关闭与对象引用共享，并准确标明fromAsync的标准年份和运行支持范围。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：复制式数组方法：排序、反转和替换](./55-不可变数组方法.md) · [下一课：Object.is：SameValue与集合相等](../09-对象函数与类进阶/57-Object-is与相等语义.md)

