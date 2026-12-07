---
title: "yield*：委派产出与结束值"
description: "yield*：委派产出与结束值的协议机制、运行例子与生命周期边界。"
track: es6
stage: 10-生成器异步与模块加载
order: 71
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/ecmascript-language-functions-and-classes.html#sec-generator-function-definitions
---

# yield*：委派产出与结束值

<MechanismDiagram id="es6-generator-promise-runner" title="Generator runner：等待后再恢复" />

**读图：** 执行器先推进游标并检查结果，结束时采用最终return，未结束则采用yield值。成功结果进入next，拒绝原因进入throw，生成器内catch可以恢复，否则拒绝最终任务。虚线表示下一轮推进而非线程切换；步骤上限不能中断一个永远pending的底层I/O。

**标准范围：ES2015。** Node实验使用版本24；浏览器专用片段单独标注。

## 委派的是迭代协议
前置是Generator基础。yield*将迭代控制交给另一个iterable，逐项向调用者产出其值；当被委派者完成时，最终return值成为yield*表达式的结果。普通for-of只消费产出值，不把最终返回值当成员，所以两种写法不总等价。

委派还涉及next输入、throw和return转发，不只是把数组复制到外层。被委派对象没有相应方法时有特定处理，不能给任何对象加一个next就假定完整兼容。基础需求是有限序列时，明确迭代契约比炫技嵌套更重要。

## 完整实验
保存 delegate.mjs，执行：
```js
import assert from 'node:assert/strict'
function* child() { yield 1; yield 2; return 9 }
function* parent() {
  const final = yield* child()
  yield final
  return 'done'
}
const cursor = parent()
assert.deepEqual(cursor.next(), { value: 1, done: false })
assert.deepEqual(cursor.next(), { value: 2, done: false })
assert.deepEqual(cursor.next(), { value: 9, done: false })
assert.deepEqual(cursor.next(), { value: 'done', done: true })
assert.deepEqual([...child()], [1, 2])
console.log('delegated values differ from completion values: passed')
```
预期通过。外层把结束值再yield才成为普通成员；不写这一步时，下游展开看不到九。数据与控制返回需要在API说明分开，避免最后一页结果被误放到return而丢失。

## 惰性与资源

理解双向通信时，可以手工写一张表：外部调用next的参数、当前暂停的yield位置、向外产出的值和最终done。第一次next没有此前yield接收输入，第二次才将参数交回子生成器；yield*还要协调内外两层游标。如果只是用for-of重新yield子项，通常没有完整转发throw、return和子生成器结束值，因此不能把两种实现视为对任意消费者完全等价。

当子游标返回done:true时，其value可以携带统计或校验结果，但它不会被数组展开自动纳入。公共接口最好将普通业务记录统一通过yield传递，把结束值限制为明确约定的控制信息；调用者只关心普通遍历时，才不会遗漏最后一条真正数据。
子生成器只在推进时执行，外层暂停也可能保留整个委派链。提前break需要消费器关闭协议；若委派给有资源的自定义游标，return必须正确释放。这里同步委派不自动等待网络，yield Promise仍只是产出一个对象，异步执行需要runner或异步生成器。

练习将分页模拟拆为多个子序列，分别产出数据并返回统计数，外层明确处理统计；测试提前退出和错误注入。验收解释委派、转发、产出与结束四种不同事实。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：new.target与内建继承：构造身份和派生结果](../09-对象函数与类进阶/70-new-target与内建继承.md) · [下一课：Generator的throw与return：恢复和清理](./72-Generator-throw与return.md)

