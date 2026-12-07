---
title: "async与await：分段执行和错误传播"
description: "分析 await 前后执行、串并行选择、错误捕获和过期结果防护。"
track: javascript
stage: 03-模块与异步
order: 36
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await
---

# async与await：分段执行和错误传播

<MechanismDiagram id="async-await-suspend-resume" title="async与await：返回接口、暂停与恢复" />

**读图：** 调用 async 建立新的原生 Promise，并立即运行到等待点之前的代码。await 先求表达式再采用输入，暂停当前执行并让调用者继续；成功后恢复为表达式值，拒绝后在等待点抛出并进入相应 catch 或向外传播。后续代码与清理决定外层结果，虚线表达结果归属，不表示回到函数开头重跑。

await 让异步逻辑能按步骤阅读，但不会暂停整个运行环境。前置是 Promise 值传播与调用栈。本课要判断函数何时开始、等待什么、谁接收错误，以及等待期间状态变化是否让结果过期。

## async 改变函数的契约

调用 async 函数得到 Promise，普通 return 值成为成功结果，内部抛错成为拒绝。即使没有 await，消费者也要按 Promise 接口处理。将同步校验函数随手改 async，可能让消费者把 Promise 当布尔值，所有输入都被判为真。

第一个 await 前的同步前缀通常立即执行。遇到 await 后，等待值按 Promise 采用规则处理，后续在稍后的异步继续里运行。当前调用者可以接着工作，其他任务也能进入。同步调用栈不会一直保留阻塞帧等网络；工具显示的异步栈是帮助追踪因果的信息。

保存为 async-order.mjs，运行 node async-order.mjs：

```js
const events = [];
async function work() {
  events.push('进入');
  const value = await Promise.resolve(2);
  events.push('恢复');
  return value + 1;
}
const result = work();
events.push('调用者继续');
console.log(await result);
console.log(events.join(' -> '));
console.log(await (async () => 5)());
```

输出 3、进入 -> 调用者继续 -> 恢复、5。即使 await 普通值，后续也存在异步继续语义，不能删掉 await 后声称时序完全相同。async 返回已有 Promise 会采用结果，但包装后的对象身份不必相同，别用对象相等判断业务任务是否相同。

## 顺序等待与重叠等待

连续 await loadFirst() 与 await loadSecond()，会等第一项完成才启动第二项。后者依赖前者输出时，顺序必要；独立读取偏好与公开分类，可以先调用得到两个 Promise，再 all 等待，使网络等待重叠。

并发是业务决策，不是看到两个 await 就改 all。写订单与扣库存可能有顺序或事务要求，远程服务也有速率和并发限制。Promise.all 失败不会自动取消其他任务。不要为了缩短一个演示的耗时，破坏真实业务依赖。

forEach 不等待 async 回调，外层可能提前结束。map 建立 Promise 数组，需要显式组合；filter、some 等同步谓词收到 Promise 时，会把对象当真值，不等里面的布尔值。异步过滤可先求出带原项的结果再筛选，或写明确的 for...of。循环里 break 只停止发新任务，已经启动的工作仍需等待或取消。

## return await 什么时候有意义

当前层只把结果交还上层时，直接 return Promise 通常足够。但当前层需要捕获并转换后续拒绝，或完成后清理资源，await 会决定错误与 finally 的发生时机。机械删除全部 return await，可能改变错误契约。

保存为 async-catch.mjs，运行 node async-catch.mjs：

```js
async function load() { throw new Error('原始失败'); }
async function translate() {
  try {
    return await load();
  } catch (error) {
    throw new Error('配置读取失败', { cause: error });
  }
}
try {
  await translate();
} catch (error) {
  console.log(error.message);
  console.log(error.cause.message);
}
```

输出配置读取失败、原始失败。去掉 try 中 await，该层立即返回后续 Promise，异步拒绝不经过这里的 catch，外层看到原始失败。是否转换错误由接口职责决定，而不是所有函数都包一层异常。

finally 中 return 会覆盖原 return，清理抛错会覆盖原异常。锁、计时器和监听器要在成功、失败、取消路径释放；异步清理也要明确是否等待。只在成功分支还资源，异常后就容易留下泄漏。

## await 期间会发生逻辑竞态

单线程不意味着异步时序安全。先搜旧关键词再搜新词，旧请求最后完成，可能覆盖新结果。await 前保存的局部值是本次数据；await 后读外部对象则可能看到其他任务修改。区分局部快照与共享状态，才能定义结果归属。

保存为 async-race.mjs，运行 node async-race.mjs。完全离线，完成顺序由代码控制：

```js
let currentVersion = 0;
let displayed = '';
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
async function show(promise) {
  const version = ++currentVersion;
  const text = await promise;
  if (version !== currentVersion) return;
  displayed = text;
}
const older = deferred();
const newer = deferred();
const oldTask = show(older.promise);
const newTask = show(newer.promise);
newer.resolve('新结果');
await newTask;
older.resolve('旧结果');
await oldTask;
console.log(displayed);
```

输出新结果。版本检查保障“只有最新任务能写界面”，AbortSignal 帮助节省旧任务资源，两者目的不同。仅 abort 不能保证所有第三方库及时停止，也无法撤销已完成的远程写入。写操作通常还需要幂等与服务器事务。

共享 loading 也要关联任务版本。旧请求 finally 直接设置 false，可能关闭新请求的加载态；清理应只释放本次拥有的资源，不能把全局状态误认为单任务状态。测试时用可控 Promise 改变完成顺序，比随机延迟更稳定。

## 让步与性能边界

await Promise.resolve 把后续分到微任务，但连续微任务可能阻止浏览器绘制。长计算想保留交互，需要减少工作、按宿主任务切片或使用 Worker。循环里加 await 不等于性能问题已解决，更不能把网络等待时间当 CPU 消耗。

一次异步函数可能跨多个恢复点。每次恢复都应重新确认取消、版本或资源是否仍有效；并不是每个字段都要复制，而是识别提交状态所需的一致性边界。把开始、等待、成功、失败和最终清理列成路径，可帮助找出提前 return 遗漏的状态。

## 异步迭代的适用边界

for await...of 用于逐项等待异步可迭代对象，适合读取流或分页结果。它不意味着循环内的多项任务会并发，反而清楚地串行消费。对普通同步数组也可使用，但会增加异步等待语义，若每项只是同步值，通常没有必要。

当迭代生产者持有资源，提前 break 也需要关闭约定；消费者取消应传递到生产者，而不是只退出本地循环。还要区分“数据项是 Promise”与“迭代器的 next 返回 Promise”，二者在协议层不同。先写出逐项完成、出错和提前结束的时间线，再选择循环形式，避免把新语法当自动并发工具。

## 练习与验收

把两项独立受控任务分别写为串行和先启动再等待，比较启动顺序，不写精确毫秒断言。修复 async filter 并保留输入顺序；扩展竞态实验，让旧任务拒绝也不能清空新结果。验收能标出每个 await 的暂停范围、错误归属、并发依据与状态检查点，理解语法使控制流清楚，但不自动提供事务或取消。

官方核验日 2026-12-04。[async 函数](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function) · [await](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await) · [阶段](./index) · [路线](../index)。

[上一课：Promise组合：all、allSettled、race与any](./35-Promise并发组合.md) · [下一课：微任务：Promise反应与queueMicrotask](./37-微任务队列.md)

