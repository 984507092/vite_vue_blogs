---
title: "Promise组合：all、allSettled、race与any"
description: "比较 all、allSettled、race、any 的顺序、失败、空集合与取消边界。"
track: javascript
stage: 03-模块与异步
order: 35
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all
---

# Promise组合：all、allSettled、race与any

<MechanismDiagram id="promise-all-indexed-aggregation" title="Promise.all：计数与输入索引分别保存" />

**读图：** 左列枚举输入并为每项保存稳定索引，采用每项结果后登记成功与失败处理器。右列中不同项可按任意顺序完成，成功时写回原索引位置并递减剩余计数，全部成功后交付数组；首次拒绝则让聚合结果拒绝，但不会自动取消其他任务。实现还必须正确处理空输入、迭代抛错与 thenable 重复通知，不能只在最后一个索引回调里返回结果。

<MechanismDiagram id="promise-combinators" title="四种 Promise 组合器怎样选择终态" />

**读图：** 四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。

多个任务何时一起等待，某个失败是否中断，最快成功还是最快结算？Promise组合表达不同完成条件，前置是Promise链。本课把结果顺序、空集合与取消边界讲清，不把all当并发限流器。

## 四种完成条件

all要求全部成功，任一拒绝使组合拒绝，结果按输入顺序而非完成时间；allSettled等待全部结算并保留状态；race采用最先结算，无论成功失败；any采用首个成功，全部失败才AggregateError。空输入行为不同，应按接口文档与实际实验确认。

这些方法接收可迭代值，可同化普通值和Promise，但不会替你启动所有任务。若数组里已经调用异步函数，任务可能早已开始；传函数数组只是普通函数值，不会自动执行。并发限制需要任务工厂与调度器。

## 完整实验

保存promise-combine.mjs，运行node promise-combine.mjs：

```js
const delay = (value, milliseconds, fail = false) => new Promise((resolve, reject) =>
  setTimeout(() => fail ? reject(new Error(value)) : resolve(value), milliseconds));
console.log(await Promise.all([delay('slow', 10), delay('fast', 1), 3]));
console.log((await Promise.allSettled([Promise.resolve(1), Promise.reject('x')])).map(item => item.status));
console.log(await Promise.any([Promise.reject('bad'), Promise.resolve('ok')]));
console.log(await Promise.all([]));
```

预期slow/fast/三，fulfilled/rejected，ok，空数组。时间只用于区分，不应在测试里断言毫秒精确相等。

## 失败不等于取消

all拒绝后，其他底层任务仍可能继续执行和产生副作用。race做超时只让组合先拒绝，不会自动停止网络或定时器；使用AbortController和资源清理才可能取消支持的操作。对写请求尤其不能以外层失败推断服务端没执行。

allSettled适合批量导入报告，但部分成功需要明确呈现，不是一律整体成功。any可用于冗余读取，也会增加资源和费用，需要取消失败竞争后的无用任务或限制范围。

## 实际策略

表单初始化可能需要全部关键数据，all合理；独立图片处理可收集全部状态；多镜像择一成功可any；竞速缓存与网络需处理一致性。选择由业务完成条件，而不是哪个方法名字熟悉。

大量Promise一次all会耗连接和内存，后面受限并发课实现worker池。结果顺序、错误归属与取消策略都要在契约里，不能只返回一个布尔值隐藏部分失败。

## 结果与任务身份

结果按输入顺序不代表任务按序完成，保存业务id比用完成回调顺序更新列表可靠。allSettled保留每项状态可用于批处理报告，但部分失败不能被一个总成功标志隐藏。空集合的业务含义也要单独定义。

race超时后底层工作可能继续写入，any成功后其他请求也可能消耗资源。组合器不提供事务回滚，副作用需要幂等、取消和结果核对。别把客户端Promise拒绝当服务器未执行证明。

## 限额

大数组一旦调用工厂已启动全部任务，再all无法限流。受限池先持有函数，按槽位启动；并发数与每秒速率也不同，服务配额需额外策略。


## 取消与事务

all拒绝只改变组合结果，不回滚已经成功的写入，也不停止其他任务。批量业务需要部分结果和补偿策略，不能把Promise.all当数据库事务。任何重试都保留业务id并核对结果。

空集合行为应写进业务规则，零任务all成功不代表用户已完成要求；any空输入失败也需合理提示。测试边界比只测三个延迟成功更有价值。


## 空输入与等待对象

空集合暴露组合方法的不同语义：all 与 allSettled 会完成为空数组，any 因没有成功者而拒绝，race 则会一直等待。测试 race 空输入时不要直接无限 await，可只检查它未触发已登记回调，并及时结束实验。

组合方法接收的是已经启动的 Promise 时，工作往往在组合之前就发生。要控制启动数量，传递任务工厂给并发池，而不是先 map 调用全部请求后再分组等待。等待方式控制结果收集，不能倒回已经产生的网络副作用。

## 练习与验收

实现三任务批处理报告，保留失败原因与输入id；证明all失败后另一个计时器仍运行。验收区分完成条件与执行数量，不把Promise组合当事务或自动撤销。

官方核验日2026-12-04。[参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all) · [阶段](./index) · [路线](../index)。

[上一课：Promise：状态、反应与值传播](./34-Promise状态与链.md) · [下一课：async与await：分段执行和错误传播](./36-async与await.md)

