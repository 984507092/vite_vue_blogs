---
title: "数组解构：游标推进、跳项与关闭"
description: "数组解构：游标推进、跳项与关闭的独立机制、反例与可复现实验。"
track: es6
stage: 12-解构装饰器与知识核验
order: 105
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/#sec-iteratorbindinginitialization
---

# 数组解构：游标推进、跳项与关闭

<MechanismDiagram id="es6-pattern-iterator-close" title="数组解构：推进、跳项与关闭" />

**读图：** 从可迭代入口取得游标，每个位置推进一次；跳项只是不建立绑定，并不跳过next工作。满足有限模式后，按协议请求提前关闭，来源finally因此可能执行。rest则继续收集到结束，所以无限来源不能直接用它全量物化。

**范围：ES2015。** Node实验基线为24，库模型与原生语言能力分别说明。

## 模式消费的是迭代值
前置是Iterator协议。数组解构不是按对象属性名first、second寻找，而是取得迭代器并推进。逗号空位也会消费对应项，只是不创建绑定；rest会收集后续全部结果。因此给无限来源使用rest会永不完成，需要先有有限预算。

只取前几项后，解构可按协议关闭迭代器；生成器的finally因此能观察到提前结束。字符串也按自身迭代器产出码点，但仍不等于字素。普通类数组只有length和数字属性，不自动可用于数组解构。

## 完整实验
保存 destructure-iterator.mjs，执行：
```js
import assert from 'node:assert/strict'
const events = []
function* values() {
  try {
    for (const value of [10, 20, 30]) { events.push('read:' + value); yield value }
  } finally { events.push('close') }
}
const [first, , third] = values()
assert.equal(first, 10)
assert.equal(third, 30)
assert.deepEqual(events, ['read:10', 'read:20', 'read:30', 'close'])
assert.deepEqual([...'😀'], ['😀'])
assert.throws(() => { const [item] = { 0: 'x', length: 1 }; return item }, TypeError)
console.log('destructuring consumes and closes an iterator: passed')
```
预期通过。未绑定第二项仍然触发read:20；读取三项后生成器尚未普通完成，关闭请求让finally执行。这个控制流与访问一个已有数组索引不同。

## 外部资源的限制
自定义迭代器每次next可能做工作，默认表达式也可抛错；关闭方法又可能失败。解构不是事务，不会回滚已读取数据或外部副作用。文件或消息游标应有明确所有者，复杂读取使用显式循环更易管理。

需要只取两项时不要先Array.from全部再解构，前者可能全量分配。反过来，若必须验证来源恰好两项，简单取两项提前关闭并没有证明没有第三项，应显式检查完成状态。

## 验收

默认值在数组解构里同样只针对取得的undefined，而不是游标不存在这个概念本身。来源提前done后，后续普通绑定取得undefined并可使用默认；某一项实际yield undefined也会触发同样结果。如果要区分来源缺项与显式undefined，就不能只依赖最终绑定值，需要显式推进并检查done。

解构中的嵌套模式还可能在取得对象后继续访问其getter，失败时应按算法关闭外层游标。测试只检查最后三个数会漏掉清理语义，记录next次数和return/finally信号更有解释力。
测试空来源、少项默认、逗号跳项、rest和提前关闭；为恰好两项协议写严格消费器。说明“取到两项”与“只有两项”的逻辑差别，记录资源关闭是否发生。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：嵌套与参数解构：逐层默认和失败定位](./104-嵌套与参数解构.md) · [下一课：类装饰器：构造器替换与身份](./106-类装饰器.md)

