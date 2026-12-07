---
title: "JavaScript异步"
description: "理解 Promise、async 与 await 的执行顺序，处理并发、错误、取消和过期结果。"
track: fullstack
stage: "03-前端应用开发"
order: 3
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises"
  - "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function"
  - "https://developer.mozilla.org/en-US/docs/Web/API/AbortController"
---

# JavaScript异步

<MechanismDiagram id="promise-combinators" title="四种 Promise 组合器怎样选择终态" />

**读图：** 四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。

<MechanismDiagram id="async-await-suspend-resume" title="async与await：返回接口、暂停与恢复" />

**读图：** 调用 async 建立新的原生 Promise，并立即运行到等待点之前的代码。await 先求表达式再采用输入，暂停当前执行并让调用者继续；成功后恢复为表达式值，拒绝后在等待点抛出并进入相应 catch 或向外传播。后续代码与清理决定外层结果，虚线表达结果归属，不表示回到函数开头重跑。

## 目标与前置

异步表示操作发起后，结果在以后通过约定机制交回。理解函数与进程之后，本篇用 Node.js 的计时器观察 Promise 的顺序，并把同样的思路用于前端请求。目标是知道何时等待、何时并发，以及失败时谁来负责。

## Promise 表达未来结果

Promise 是未来成功值或失败原因的容器，有待定、已兑现、已拒绝等状态。then 注册成功处理，catch 注册失败处理；返回新 Promise 可以继续组合。async 函数总返回 Promise，await 等待其结果并暂停当前 async 函数，主线程可以继续执行其他工作；它不会把 CPU 循环变成后台线程。

同步代码先运行，Promise 的后续处理通常排入微任务，计时器回调属于另一类后续任务。微任务在相应检查点被清空，长链也可能拖延页面更新。因此“异步”不天然等于“不卡顿”，重要的是工作量及调度方式。

## 观察顺序与并发

保存为 async-demo.mjs，使用 Node.js 运行：

~~~javascript
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
console.log("A");
Promise.resolve().then(() => console.log("B"));
setTimeout(() => console.log("C"), 0);
console.log("D");

async function loadTitle(id) {
  await sleep(20);
  return "task:" + id;
}
const titles = await Promise.all([loadTitle("t1"), loadTitle("t2")]);
console.log(titles);
~~~

在该代码结构中，前四个日志预期按 A、D、B、C 排列，最后是两个标题。计时器 0 表示可调度的最早条件，不保证恰好零毫秒。两个 loadTitle 在传入 Promise.all 前已开始，Promise.all 等待全部成功；如果依次 await 两个调用，则后者要等前者完成才开始。

Promise.all 任一成员拒绝会令整体拒绝，但不会自动取消其他工作。需要分别收集成败可以用 Promise.allSettled。独立请求可以并发，有依赖的请求必须按顺序，例如先拿项目 ID 再查询该项目任务。无限并发数百请求会压垮服务端，应设置合理并发上限。

## 错误和竞态怎样进入产品

await 处的拒绝会抛出异常，可用 try/catch/finally 收口；finally 适合恢复加载状态，但不能吞掉失败。未返回或未等待一个 Promise，可能使外层在工作未完成时就显示成功。forEach 不会等待 async 回调完成，需要顺序时用 for...of，需要并发时用 map 加组合器。

搜索输入快速变化时，旧请求可能比新请求晚返回，覆盖新结果。可以给每次请求一个递增编号，只采纳当前编号；或使用 AbortController 取消不再需要的 fetch。取消主要表达客户端不再等待，不能保证服务端写入回滚，因此写操作还应有独立的幂等与查询策略。

组件卸载也会使请求结果失去展示对象，应停止订阅、清理定时器并处理取消。将“请求中、成功、失败、已取消”作为明确状态，比一个布尔 loading 加随意 catch 更容易维护。

## 练习与验收

让 t1 延迟 80ms、t2 延迟 10ms，模拟连续搜索，只展示最后输入的结果。再制造一次拒绝，确认加载状态恢复且用户看见可理解的失败。验收时解释 Promise.all 不会自动取消，以及 async 为什么不能解决大循环阻塞。

## 官方参考

[使用 Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises) 介绍组合；[async 函数](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function) 和 [AbortController](https://developer.mozilla.org/en-US/docs/Web/API/AbortController) 定义等待与取消。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
