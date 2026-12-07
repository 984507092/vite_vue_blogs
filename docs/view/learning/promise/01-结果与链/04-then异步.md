---
title: "then异步：注册、回调与新Promise"
description: "解释反应不会同步插入调用栈、多个监听的次序以及新链的独立结果。"
track: promise
stage: 01-结果与链
order: 4
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/then
---

# then异步：注册、回调与新Promise

<MechanismDiagram id="promise-child-chain-resolution" title="Promise 链：回调结果决定新子链" />

**读图：** 调用 then 会立即返回新子链，上游结算后再异步运行对应处理器。处理器返回普通值使子链成功，返回 Promise 或 thenable 则采用最终结果，抛错则拒绝子链。下游继续处理这个新结果，不会把上游改写。图中的三条分支按回调实际结果选择，缺失处理器则透传原值或原拒绝原因。

一个已经成功的 Promise，then 会不会立刻调用回调？前置是调用栈与执行器。本课目标是从注册、结算和反应三个时点分析，避免接口有时同步、有时异步，使调用者无法可靠初始化状态。

## then登记反应并返回新结果

then 接受成功与拒绝处理器，返回另一个 Promise。无论上游已经结算还是仍等待，用户处理器都不会在当前调用栈中同步插入执行。这样调用者可以先拿到返回值、完成本次初始化，再由反应继续。

异步边界的重要性不是“故意慢一点”，而是消除时机分叉。若缓存命中同步回调、未命中异步回调，同一接口在两种数据状态下就可能改变变量初始化或清理顺序。Promise 对处理器提供统一的异步行为，但不保证网络或其他任务的全局总顺序。

## 实验：已结算与稍后登记

保存为 then-order.mjs，运行 node then-order.mjs：

```js
const events = [];
const source = Promise.resolve(2);
const first = source.then(value => {
  events.push('first');
  return value + 1;
});
const second = source.then(value => {
  events.push('second');
  return value * 10;
});
events.push('sync');
console.log(events.join(','));
console.log(await first, await second);
console.log(events.join(','));
console.log(await source);
```

输出 sync，随后 3 20，再是 sync,first,second，最后 2。两个 then 按登记顺序观察同一上游，创建不同子链，转换没有改变 source。上游对象值若可变仍可能被修改，Promise 不负责深冻结。

对尚未完成的 source 登记，回调要等上游结算才安排。对已完成 source 再登记，同样异步。实现必须同时处理两条路径；只在结算瞬间清一次等待数组，会漏掉稍后注册的处理器。

## 一次结算不等于一个消费者

一个 Promise 可多次调用 then，每次登记对应处理器，每个处理器对该结果至多调用一次。then 不会重新运行原执行器，也不“消耗”成功值。需要重新发请求时，应再次调用任务工厂，而不是给旧 Promise 多加 then。

每个 then 返回的新 Promise 有独立状态。成功处理器返回值、抛错或返回另一个异步对象，决定的是这个子链。把两个 then 分别挂在 source 上，是两条分支；连续 source.then(...).then(...) 才有前后数据依赖。这种结构差异决定错误归属和等待关系。

## 可选处理器不是随意类型转换

成功或失败处理器不是函数时，按缺失处理器处理，而不是把任意值当回调调用。缺成功处理器透传成功值，缺拒绝处理器透传拒绝原因。由此可以只写 then(undefined, handler)，或者使用 catch 表达。

回调的 this 不应被当作业务接收者。A+ 要求以函数调用方式执行，而不是当 reaction 对象的方法，严格模式下 this 应是 undefined。自定义实现如果写 reaction.callback(value)，可能偷偷把内部对象暴露给回调。本项目用 Reflect.apply 明确调用方式，A+ 阶段会测试它。

## 调度机制与A+边界

现代原生 Promise 反应使用微任务语义，课程项目也选择 queueMicrotask。Promises A+ 只要求处理器在当前执行栈仅含平台代码后调用，并不指定浏览器微任务、Node 阶段或 queueMicrotask 这个 API。通过 A+ 不代表与原生所有调度细节一致。

也不能说“then 在下一个事件循环”就算准确。浏览器微任务可能在进入下一个普通任务前完成，多个微任务还会继续追加。下一阶段会单独实验微任务检查点。当前只依赖必要事实：then 不会同步执行用户处理器。

## 回调内再登记的时序

某个处理器运行时又给同一 source 登记 then，新处理器仍需要排队。已经登记的其他处理器不能被覆盖，也不能因为 flush 清空数组而丢失新记录。实现取出当前批次，再分别安排反应，可让登记与执行的职责保持清楚。

测试应验证每个处理器调用次数，而不只检查最后数组里有某字符串。若两次执行产生相同值，简单 includes 会掩盖重复通知。记录带序号的事件，能够定位到底是结算多次、队列重复还是兄弟分支本就各执行一次。

## 实际故障与验收

日志错序常见于把登记当执行：then(callback) 执行了登记，但 callback 尚未运行。外部变量此时还未赋值，应把后续依赖放入链或 await。不要给变量设默认值掩盖早读，结果应由完成接口传递。

练习分别给同一 Promise 登记两条分支，与连续两步链比较输出；再在完成后登记第三个处理器，证明它仍运行。验收能够标出注册、结算和反应的时点，解释每个返回实例，以及异步调用约束为何有助稳定接口。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/then) · [阶段](./index.md) · [路线](../index.md)。

[上一课：执行器：同步启动与返回值](./03-执行器同步.md) · [下一课：链值传递：return决定下游等待什么](./05-链值传递.md)
