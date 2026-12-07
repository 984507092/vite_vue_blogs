---
title: Generator 生成器与 yield
description: 学习Generator 生成器与 yield的协议、执行机制与项目边界。
---

# Generator 生成器与 yield

<MechanismDiagram id="es6-generator-promise-runner" title="Generator runner：等待后再恢复" />

**读图：** 执行器先推进游标并检查结果，结束时采用最终return，未结束则采用yield值。成功结果进入next，拒绝原因进入throw，生成器内catch可以恢复，否则拒绝最终任务。虚线表示下一轮推进而非线程切换；步骤上限不能中断一个永远pending的底层I/O。

## 调用生成器不立即跑完整函数

function* 返回生成器对象，函数体在 next 时按段执行，yield 暂停并产出值。生成器既有迭代器行为，又可以作为 iterable。它是同步控制流工具，不自动创建线程，也不让 CPU 工作变成并行。

```js
function* sequence() {
  try {
    const input = yield 'ready'
    yield input * 2
    return 'finished'
  } finally {
    console.log('cleanup')
  }
}
const iterator = sequence()
console.log(iterator.next())
console.log(iterator.next(3))
console.log(iterator.next())
console.log(Array.from((function* () { yield 1; yield 2; return 3 })()))
```

首次 next 的参数通常没有可交给的前一个 yield，因此不作为函数普通参数使用。第二次传三会成为暂停处 yield 表达式的结果，再产出六。最终 return 得到 done:true，for...of 与 Array.from 不把结束返回值当普通产出，所以最后数组只有一二。

## 双向通信与错误

调用者可以通过 next 传值，通过 throw 注入错误，通过 return 请求结束。生成器内部 try/catch/finally 可以处理相应控制流。实现消费协议时要清楚错误由哪方接住，不能把每个 yield 误当成完整事务提交点。

yield* 委派给另一个 iterable，并可以接收其最终返回结果；它比手动循环更紧密地参与协议。若只需要普通数组映射，不必为了“高级”把所有函数都改生成器。它的价值在惰性序列、状态过程与有明确消费方的控制流。

## 与 async/await 的关系

早期异步库可以让生成器 yield Promise，由执行器负责等待再 next。这需要外部 runner，生成器自身不会等待网络。async/await 是后续语言机制，二者历史关联不代表相同语法或同一标准版本。Promise 专题会讲等待和结果采用的边界。

生成器保留暂停栈和局部状态，只要游标仍被引用，相关对象也可能保留。大量未完成生成器需要生命周期管理，不能认为惰性就没有内存成本。资源 finally 也应通过消费方正确关闭触发。

## 关闭生成器时怎样走进 finally

生成器有创建、执行、暂停和完成等状态。调用函数只得到对象，第一次 `next` 才进入函数体；一个 `yield` 把控制权交回调用者，后续恢复从暂停点继续。已经完成的生成器再次推进，只会得到 `done:true`，不会从头重新开始，重新执行需要重新调用生成器函数。

```js
function* rows() {
  console.log('open')
  try {
    yield 'A'
    yield 'B'
  } finally { console.log('close') }
}
const iterator = rows()
console.log('created')
for (const row of iterator) {
  console.log(row)
  break
}
console.log(iterator.next())
```

执行 `node generator-close.mjs` 的顺序是 `created`、`open`、`A`、`close`，最后结果已完成。循环提前退出调用 `return`，返回控制流经过生成器的 `finally`。但若函数体从未启动就调用 `return`，它没有进入这里的 `try`；若游标被遗忘又没有显式关闭，也不保证立即执行该清理。因此实际资源何时获取、谁拥有游标必须一起设计。

清理块中理论上还能继续 `yield`，这会让关闭过程再次暂停，初学项目应避免这样做。有限数据生成通常采用简单同步释放，消费方则使用有上限的循环并在异常路径关闭。不要把暂停栈当成可持久化任务状态，进程退出后它不会自动恢复；可靠任务需要显式保存业务进度和重试信息。

委派表达式 `yield* child()` 不只是把子生成器产出的普通值接过来，它还把子生成器最终的返回值作为整个表达式结果。外层可以用局部变量接住该返回值，再决定下一步产出；普通 `for...of` 则忽略最终返回值。排查缺失结果时，先确认它来自 `yield` 还是 `return`，再判断消费方是否会采用结束值。把业务数据全部通过产出协议传递，结束值只做明确约定的控制信息，通常更易理解。

## 练习与验收

异步应用不能停留在“yield一个Promise”的描述。完整链路分为[yield*委派](../10-生成器异步与模块加载/71-yield委派.md)、[throw与return控制](../10-生成器异步与模块加载/72-Generator-throw与return.md)、[Thunk启动](../10-生成器异步与模块加载/73-Thunk与回调适配.md)和[可运行runner](../10-生成器异步与模块加载/74-Generator异步执行器.md)。runner等待结果后才恢复生成器，生成器自身不自动等待网络；现代异步生成器则有另一套Promise化next协议。

实现分页结果的有限同步模拟，用 break 提前退出观察 finally；再手动 next、throw、return。验收说明暂停点、产出值、恢复输入和结束结果四种含义，知道生成器不是线程、不是自动异步 I/O，也不是可靠任务检查点。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：forof与forin](./20-forof与forin.md) · [下一课：ESModule](./22-ESModule.md)

