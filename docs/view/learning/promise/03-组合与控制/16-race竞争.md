---
title: "Promise.race：最早结算者"
description: "实验异步竞争、空输入与超时包装，说明等待退出不代表工作取消。"
track: promise
stage: 03-组合与控制
order: 16
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/race
---

<MechanismDiagram id="promise-combinators" title="四种 Promise 组合器怎样选择终态" />

**读图：** 四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。

# Promise.race：最早结算者

一个操作要么返回结果，要么超过截止时间就让调用者退出，常见写法是 race。前置是单项结算与 all。本课解释“最早结算”与“最快成功”的差别，并展示等待停止不等于底层工作停止。

## race看成功也看失败

race 接受 iterable，采用其中第一个导致整体结算的结果。第一个是成功则成功，第一个是拒绝则拒绝；它不会忽略失败等待后续成功。普通值也可参与，经 Promise 采用与反应规则影响结果。

空输入永远 pending，因为没有候选者通知结果。非空但所有项永远 pending 也一样。即使输入包含已成功值，用户处理器仍异步执行，不能拿 race 当同步检查 Promise 状态的方法。

## 实验：受控竞争

保存为 race.mjs，运行 node race.mjs：

```js
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
const slow = deferred();
const fast = deferred();
const result = Promise.race([slow.promise, fast.promise]);
fast.reject(new Error('先失败'));
slow.resolve('稍后成功');
try { await result; } catch (error) { console.log(error.message); }
const events = [];
Promise.race([7]).then(value => events.push(value));
events.push('sync');
await Promise.resolve();
console.log(events[0]);
let emptySettled = false;
Promise.race([]).then(() => { emptySettled = true; });
await Promise.resolve();
console.log(emptySettled);
```

预期先失败、sync、false。前两个候选不是按输入位置选择，fast 先拒绝导致整体拒绝。最后不 await 空 race，避免实验永久等待。第二段只断言同步标记先出现，不依赖为所有采用层数硬编码微任务次数。

## 超时包装的常见误区

将真实请求与一个定时拒绝 Promise 做 race，能让调用者超时退出，但请求仍可能运行。之后它完成可能更新外部状态，远程写入也可能已经生效。要节省资源，需要传 AbortSignal；要防旧结果覆盖，还需要任务版本；写入可靠性需要服务端幂等。

如果请求很快成功，超时计时器仍要清理，否则进程或页面会留下无用工作。定时拒绝虽然可能已被 race 登记处理，不代表资源清理可以省略。课程的 withDeadline 在 finally 中移除 timer 和监听，具体实现位于控制课。

## 竞争的资源成本

同时请求多个镜像会增加带宽和服务压力。对只读公开数据可按策略竞争，但每个候选应有相同响应校验，不能谁先返回就信谁。第一个响应是错误页或无效 JSON，可能需要在校验后才作为成功候选，此时 any 可能更贴近目标。

对写入请求竞速通常更危险，可能重复扣款或创建记录。Promise API 不知道业务副作用，不能凭“只取第一个结果”认定其他动作没发生。设计时先判断可重入和幂等，再决定竞争。

## 在途失败是否还会被观察

race 为每个候选登记反应，整体结算后，后续候选的拒绝不会改变它。但候选内部另有未返回分支，仍可能无人处理。不能把 race 当全局错误吸尘器，只能覆盖直接提供给它的结果。

也不要无上限存储全部候选以便调试。完成后清理自家引用与监听，记录有限的任务信息。Promise 状态固定并不保证闭包和底层资源自动释放。

## A+与组合器的关系

race 是 ECMAScript 静态方法，不属于 Promises A+ 的 then 互操作规范。教学实现可以用每项 then(resolve,reject) 组合，但迭代器异常、子类构造与任务调度仍有额外细节。官方 A+ 通过只证明底层协议，组合行为需单测。

本项目提供常用 race，明确不声明完整原生静态泛型或 species 支持。理解实现足以解释竞争结果，但生产继续使用内建 Promise 及平台取消接口。

## 竞争前先定义业务完成

候选返回一个 Response 不等于业务数据可用，解析与校验可能仍在后面。如果希望竞争的是有效记录，就把这些步骤包含进候选 Promise。若只竞争连接建立时间，接口又应明确返回连接而非已加载数据。

winner 的选择也需要记录来源与版本，后续错误不能无上下文归因给网络。对外部请求应设置总预算，避免备用竞争放大流量。在测试中用可控完成函数验证先失败、先成功和永不完成三类，再决定 race 是否真的表达目标。

## 练习与验收

构造先失败后成功的候选，再改为 any 比较结果。给计时器 race 加 finally 清理，确认快速成功后没有残留计时等待。验收需要解释最早结算、空输入与异步观察，指出超时退出、取消请求、撤销写入三者为何不同。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/race) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Promise.allSettled：记录每项结果](./15-allSettled收集.md) · [下一课：Promise.any：首个成功与AggregateError](./17-any首个成功.md)
