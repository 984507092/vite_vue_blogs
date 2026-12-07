---
title: "await运算符：暂停范围与依赖顺序"
description: "用受控实验理解await的值采用、暂停与恢复、串行并发、错误传播及异步清理。"
track: promise
stage: 02-采用与调度
order: 13.5
date: 2026-12-04
sources:
  - https://262.ecma-international.org/8.0/#sec-async-functions-abstract-operations-async-function-await
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await
---

# await运算符：暂停范围与依赖顺序

<MechanismDiagram id="async-await-suspend-resume" title="async与await：返回接口、暂停与恢复" />

**读图：** 调用 async 建立新的原生 Promise，并立即运行到等待点之前的代码。await 先求表达式再采用输入，暂停当前执行并让调用者继续；成功后恢复为表达式值，拒绝后在等待点抛出并进入相应 catch 或向外传播。后续代码与清理决定外层结果，虚线表达结果归属，不表示回到函数开头重跑。

## 学习目标与前置

前置是 [async 函数的返回契约](./13-async与await.md)、[采用结果](./09-resolve同化.md) 与 [微任务](./12-微任务检查点.md)。本课独立回答三个问题：await 在等待谁、暂停了谁、拒绝从哪里继续传播。async 与函数体内 await 属于 ES2017；模块顶层 await 属于 ES2022，不能因为现代 `.mjs` 能执行，就把顶层形式也标成 ES2017。下面均放在显式 async 函数内，入口用 catch 管理失败。

## 先求表达式，再采用结果，最后恢复

执行 `await expression` 时，先求 expression，因此调用任务函数仍会立即启动它。得到值后，按照原生采用语义取得最终结果：普通值可以成为成功值，Promise 或 thenable 需要等待其结果。成功时，await 表达式的值是成功值；拒绝时，恢复当前函数并在该位置抛出拒绝原因，交给最近的 try/catch，未捕获则拒绝当前 async 函数的返回 Promise。

暂停的是当前 async 函数本次执行中等待点之后的部分。当前调用栈会继续运行其他代码，其他请求和回调也可推进，并非整个线程都在原地阻塞。即便等待普通值或已成功 Promise，等待点之后也稍后继续，不会同步跳过这个边界。保存为 `await-value.mjs`，执行 `node await-value.mjs`：

```js
const events = [];
async function calculate() {
  events.push('before');
  const value = await 2;
  events.push('after');
  return value + 1;
}
const result = calculate();
events.push('caller');
result.then(value => console.log(value, events.join(' -> ')));
```

输出 `3 before -> caller -> after`。不能把“输入已经完成”推成“后续同步执行”；也不能把 await 用作让页面必然绘制的指令。大量同步 CPU 计算仍在当前线程，微任务链持续追加还会推迟普通任务，需要按目标使用任务切片或 Worker。

## 串行与并发从启动时机判断

若 B 需要 A 的结果，先 await A 再启动 B 才符合依赖。若两项独立，可以先启动，再用 `Promise.all` 一起等待。下面用显式释放结果的任务替代随机延时，记录第二项到底何时启动。保存为 `await-start.mjs`，执行 `node await-start.mjs`：

```js
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}
async function main() {
  const events = [];
  const first = deferred();
  const second = deferred();
  const secondStarted = deferred();
  const runFirst = () => { events.push('A'); return first.promise; };
  const runSecond = () => {
    events.push('B');
    secondStarted.resolve();
    return second.promise;
  };
  async function serial() {
    const left = await runFirst();
    const right = await runSecond();
    return [left, right];
  }
  const serialResult = serial();
  console.log('serial start:', events.join(','));
  first.resolve('a');
  await secondStarted.promise;
  console.log('after A:', events.join(','));
  second.resolve('b');
  console.log(await serialResult);
  events.length = 0;
  const concurrentResult = Promise.all([runFirst(), runSecond()]);
  console.log('concurrent start:', events.join(','));
  console.log(await concurrentResult);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

依次看到串行只启动 A、释放 A 后才出现 B、结果 `['a','b']`；组合调用时 A/B 都已启动。第二次使用已经结算的受控值，重点仍是调用发生在何时，不用它量测请求耗时。真实并发应把尚未完成的独立任务交给组合器，结果按输入顺序；大量任务应使用并发池。等待数组本身没有组合语义：`await tasks` 得到的仍是原数组，只有 `await Promise.all(tasks)` 等待成员。

## 拒绝如何进入本层catch

保存为 `await-errors.mjs`，执行 `node await-errors.mjs`：

```js
const reason = new Error('原始失败');
async function withoutAwait(task) {
  try { return task; }
  catch { return 'local recovery'; }
}
async function withAwait(task) {
  try { return await task; }
  catch (error) { throw new Error('读取失败', { cause: error }); }
}
async function main() {
  try { await withoutAwait(Promise.reject(reason)); }
  catch (error) { console.log('direct:', error === reason); }
  try { await withAwait(Promise.reject(reason)); }
  catch (error) { console.log(error.message, error.cause === reason); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

输出 `direct: true` 与 `读取失败 true`。直接 return 把结果采用交给当前函数的返回 Promise，本层同步 try 已经退出，随后拒绝不会重新跳回来。`return await` 则在 try 的动态范围内等待，拒绝在等待点抛出，所以本层能包装错误。若只是透传结果且没有局部错误或清理要求，直接 return 很清楚；不能将所有 return await 一概视为冗余。

本例的 `Error` cause 是现代运行时诊断能力，不属于原始 ES2017 async 语法要求。拒绝原因也不一定是 Error，可能是零或 null，应按接口约定识别，避免在 catch 中读取不存在的字段又抛新错。入口最终 catch 是异常所有者，不把失败静默变成成功值。

## 等待清理与共享状态要有归属

async 函数里 `finally` 若要保证异步释放完成，应 await 释放结果，或把该结果正确连到返回链。仅调用 `release()` 就离开 finally，当前返回值可能先于实际关闭完成。清理失败还可能覆盖原业务结果，是否保留两种错误需要明确策略；不要让后台日志失败悄悄取代原原因。

等待期间同一个对象可以被其他任务修改，即使 JavaScript 只有一个主线程也会有逻辑竞态。旧搜索后完成而覆盖新搜索就是典型例子：启动时记录请求版本，提交结果和关闭 loading 前检查它是否仍是当前版本。AbortSignal 用于节省旧任务资源，版本检查用于保护归属，两者不能互相替代；abort 也不能撤销已经完成的远程写入。

多个独立任务应尽早建立组合错误所有者。先启动 A/B，再长时间只 await A，B 若先拒绝可能触发宿主未处理拒绝诊断；独立工作通常用 all 或 allSettled 一次登记，并分别设计取消和清理。顺序代码的外观没有改变实际并发和失败通道。

## 排查与练习验收

遇到“已经 await 仍提前完成”，先检查等待的是实际 Promise、普通数组还是包装对象，再检查内部是否遗漏 return。遇到 catch 没运行，检查拒绝是否发生在本层等待点，还是另一个没有返回的分支。遇到结果覆盖，记录任务版本与提交顺序，使用受控完成函数重现旧结果晚到，不靠随机毫秒碰运气。

练习把两项独立任务改成真正依赖关系，并解释为什么不能一起启动；再给其中一项注入拒绝，确认最终等待者获得原原因。最后写一个等待异步清理的函数，受控释放前其返回 Promise 必须未完成，释放后才交付结果。验收提交输入、启动顺序、最终值和错误身份，能指出每次 await 暂停的范围及资源属于哪次任务。

## 原理图中的节点与分支

按“求值等待表达式 → 采用输入结果 → 暂停当前 async 执行 → 让出当前执行权”画主线，表达式同步抛错则直接进入当前错误处理。采用输入时分出普通值与 Promise/thenable，二者最终都通过原生结果规则继续，不能给普通值画同步穿透等待点的捷径。

在结果结算处再分两条恢复边：成功边把值交给 await 表达式并执行下一条语句；拒绝边在等待点抛出原因，有局部 catch 就进入它，没有则继续拒绝外层 async 返回 Promise。两条边都可能经过 finally，需等待的清理应在图中有独立完成节点。另画调用者继续工作的旁路，说明暂停的是当前执行，不是停止整台服务器或整个 JavaScript 主线程。

[ES2017 await 语义](https://262.ecma-international.org/8.0/#sec-async-functions-abstract-operations-async-function-await) · [阶段目录](./index.md) · [Promise 完整路线](../index.md)

[上一课：async函数：返回契约与错误出口](./13-async与await.md) · [下一课：Promise.all：顺序、失败与空集合](../03-组合与控制/14-all全部成功.md)
