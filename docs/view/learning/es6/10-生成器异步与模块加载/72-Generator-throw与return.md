---
title: "Generator的throw与return：恢复和清理"
description: "Generator的throw与return：恢复和清理的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 72
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-generator-objects
---

# Generator的throw与return：恢复和清理

<MechanismDiagram id="es6-generator-promise-runner" title="Generator runner：等待后再恢复" />

**读图：** 执行器先推进游标并检查结果，结束时采用最终return，未结束则采用yield值。成功结果进入next，拒绝原因进入throw，生成器内catch可以恢复，否则拒绝最终任务。虚线表示下一轮推进而非线程切换；步骤上限不能中断一个永远pending的底层I/O。

**标准范围：ES2015。** Node实验使用版本24；浏览器专用片段单独标注。

## 错误进入暂停点
前置是next与yield。调用iterator.throw(reason)会在当前暂停点把原因作为抛出恢复，生成器内部catch可以捕获，再继续产出；不是向已经调用完的外部函数普通throw。iterator.return(value)则请求以返回控制流结束，经过已进入的finally。

生成器尚未启动时，函数体中的try也尚未进入；先return不会自动执行其中finally。已经完成后再next不会从头开始。每个游标有自己的状态机，不能把它当每次调用都重跑的普通函数。

## 完整实验
保存 generator-control.mjs，执行：
```js
import assert from 'node:assert/strict'
const events = []
function* job() {
  try {
    try { yield 'ready' }
    catch (error) { yield 'recovered:' + error }
  } finally { events.push('cleanup') }
}
const cursor = job()
assert.equal(cursor.next().value, 'ready')
assert.equal(cursor.throw('bad').value, 'recovered:bad')
assert.deepEqual(cursor.return('stop'), { value: 'stop', done: true })
assert.deepEqual(events, ['cleanup'])
const unopened = job()
unopened.return()
assert.deepEqual(events, ['cleanup'])
console.log('suspension and entered cleanup scope: passed')
```
预期通过。清理作用域是否已进入，决定相应finally是否执行，不要根据源码里“写了finally”推断所有路径都会运行。

## 资源与错误优先级

排查时先找游标处于哪一种状态，再判断控制流。未启动时没有执行任何函数体，暂停时则保留局部变量和已进入的try作用域，完成后状态固定。throw注入后若内部catch产出新值，生成器会停在新的yield处，外部仍要继续推进或关闭；一次恢复不是自动跑到结尾。

如果生成器正在执行时再次同步进入其next，会触发重入错误，不能将它当可被任意回调并发推进的对象。由一个runner统一拥有游标，有助于把恢复、取消与异常集中在一条完成链，而不是让多个监听器分别调用next造成难以重现的顺序。
finally里再yield会使关闭过程再次暂停，初学资源管理尽量避免这种设计。清理抛错也可能覆盖原原因，必要时保留cause或聚合错误。手工推进一项后遗忘游标，不保证及时关闭文件或连接；外部资源需要明确所有权。

错误恢复也不是自动重试。catch后产出备选值可能合法，但重复外部写必须有幂等和次数预算。调用throw与取消底层请求是不同动作，runner应把signal传给具体I/O，而不是以结束生成器假装网络已停。

## 验收
分别在创建、首次yield、恢复后、完成后调用throw/return，记录状态和清理次数。为一个受控资源写关闭测试，确认提前退出不遗漏，解释为什么未开始与已暂停不能混为同一路径。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：yield*：委派产出与结束值](./71-yield委派.md) · [下一课：Thunk：延迟调用与回调完成协议](./73-Thunk与回调适配.md)

