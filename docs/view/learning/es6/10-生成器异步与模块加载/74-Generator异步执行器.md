---
title: "Generator异步执行器：采用、恢复和错误注入"
description: "Generator异步执行器：采用、恢复和错误注入的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 74
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/control-abstraction-objects.html#sec-generator-objects
---

# Generator异步执行器：采用、恢复和错误注入

<MechanismDiagram id="es6-generator-promise-runner" title="Generator runner：等待后再恢复" />

**读图：** 执行器先推进游标并检查结果，结束时采用最终return，未结束则采用yield值。成功结果进入next，拒绝原因进入throw，生成器内catch可以恢复，否则拒绝最终任务。虚线表示下一轮推进而非线程切换；步骤上限不能中断一个永远pending的底层I/O。

**标准范围：Generator ES2015；runner为应用实现。** Node实验使用版本24；浏览器专用片段单独标注。

## runner负责等待
前置是Promise、yield输入和throw。生成器本身不等待I/O，只是暂停并产出值。执行器调用next取得产出，用Promise采用它的结果；成功后next(value)，拒绝后throw(error)，直到done为真再交付结束值。这个循环把异步结果和同步状态机连接起来。

经典co库提供更广的值适配，本课只支持可被Promise采用的直接产出，避免数组或对象的隐式并发语义。每轮处理异常都要返回到同一完成Promise，不能让generator.throw再抛出的错误脱链。

## 完整执行器
保存 runner.mjs，执行：
```js
import assert from 'node:assert/strict'
function run(factory) {
  return new Promise((resolve, reject) => {
    let iterator
    try { iterator = factory() } catch (error) { reject(error); return }
    function step(method, input) {
      let result
      try { result = iterator[method](input) } catch (error) { reject(error); return }
      if (result.done) { resolve(result.value); return }
      Promise.resolve(result.value).then(
        value => step('next', value),
        error => step('throw', error),
      )
    }
    step('next')
  })
}
const value = await run(function* () {
  const first = yield Promise.resolve(2)
  try { yield Promise.reject(new Error('expected')) }
  catch { return first + 3 }
})
assert.equal(value, 5)
console.log('adopt, resume, inject rejection: passed')
```
预期五。第一次next参数没有前一个yield可接收，后续恢复值才成为暂停表达式的结果。Promise反应让步骤异步推进，避免直接递归调用大量同步thenable造成栈增长。

## 不能据此宣称完整任务系统

从调用者终点倒推，run返回Promise只有在生成器done之后才resolve；yield的成功值本身不是run的最终结果。若step忘记在result.done分支return，又继续采用result.value，可能重复推进；如果拒绝分支写成reject而不调用iterator.throw，生成器内部catch与finally也可能失去预期控制机会。这些不同实现需要能稳定区分的反例，而不只检查成功打印五。

下载包modern-tools.mjs进一步提供最大步骤数和结果对象检查，默认测试验证超限时关闭已进入的生成器。步骤预算无法限制某次yield永不完成的Promise，必须另加截止或协作取消；这里将两种预算分开，避免以一个计数器假装已经有完整资源防护。
runner没有步骤预算、取消、持久化和多任务隔离，恶意无限生成器仍可耗尽资源。结束游标也不自动取消已开始网络；若要工程使用，需要signal传到底层并在关闭路径等待必要清理。不要把每个yield当数据库提交点。

现代顺序异步通常用独立的[async函数](../../promise/02-采用与调度/13-async与await.md)与[await](../../promise/02-采用与调度/13-await运算符.md)，学习runner是为了读懂控制流和历史库，不应为简单业务强行重写一套框架。

## 验收
测试工厂抛错、产出普通值、拒绝被内部catch恢复、拒绝未捕获和最终return Promise。解释每条路径属于哪个返回Promise，并列出此教学实现尚未提供的生命周期能力。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：Thunk：延迟调用与回调完成协议](./73-Thunk与回调适配.md) · [下一课：异步迭代器：Promise结果与按需推进](./75-异步迭代器协议.md)

