---
title: "finally：等待清理并保留原结果"
description: "验证成功与拒绝后的清理时机、结果保留和清理失败覆盖规则。"
track: promise
stage: 01-结果与链
order: 8
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/finally
---

# finally：等待清理并保留原结果

<MechanismDiagram id="promise-child-chain-resolution" title="Promise 链：回调结果决定新子链" />

**读图：** 调用 then 会立即返回新子链，上游结算后再异步运行对应处理器。处理器返回普通值使子链成功，返回 Promise 或 thenable 则采用最终结果，抛错则拒绝子链。下游继续处理这个新结果，不会把上游改写。图中的三条分支按回调实际结果选择，缺失处理器则透传原值或原拒绝原因。

成功、失败和取消后都要关计时器，应该把清理写在哪？前置是链式返回与 catch。本课独立解释 finally：它等待清理，但通常不把清理返回值当作主结果。这个规则让资源管理与业务转换可以分开。

## 清理与结果转换不同

finally(callback) 在上游成功或拒绝后运行 callback，通常保留原成功值或原拒绝原因。callback 不接收原值，因为它的任务是做共同清理，不是转换业务数据。需要结果时使用 then 的明确处理器，而不是依赖不存在的参数。

“通常”有例外：清理回调抛错，或返回最终拒绝的 Promise，下游会拒绝为清理错误。清理本身也可能失败，例如写入关闭标记或释放外部资源。这一优先级必须说明，不能以为 finally 永远不改变结果。

## 实验：普通返回、异步清理和覆盖

保存为 finally.mjs，运行 node finally.mjs：

```js
console.log(await Promise.resolve(7).finally(() => 100));
const reason = new Error('原失败');
try {
  await Promise.reject(reason).finally(() => 'ignored');
} catch (error) {
  console.log(error === reason);
}
let finishCleanup;
const cleanup = new Promise(resolve => { finishCleanup = resolve; });
let completed = false;
const result = Promise.resolve('文档').finally(() => cleanup);
result.then(() => { completed = true; });
await Promise.resolve();
console.log('清理前:', completed);
finishCleanup();
console.log(await result);
try {
  await Promise.resolve('文档').finally(() => { throw new Error('清理失败'); });
} catch (error) {
  console.log(error.message);
}
```

预期 7、true、清理前: false、文档、清理失败。返回 100 不覆盖 7，等待中的 cleanup 则推迟完成。若清理内部启动任务却不 return，该任务同样脱链，finally 不会扫描回调内部所有异步动作。

## 与then双参数的区别

可以用 then 的成功和失败分支各写清理，但容易只改一边，或在拒绝分支忘记重新抛出。finally 为共同逻辑提供语义入口。手写实现通常先等待 callback 返回，再恢复成功值或重新抛出原原因，本项目源码采用这一结构。

若 callback 不是函数，标准行为相当于忽略，不应直接调用它导致 TypeError。类的 finally 还有构造器与 species 等规范细节；本项目只实现教学类的固定构造器语义，不因为 finally 单测通过就声称复制所有原生行为。

## 资源属于哪一次任务

一个全局 loading 不能总在任意请求 finally 中设 false。旧请求结束时，新请求可能还在等待；应关联请求版本，或用活跃计数和清楚生命周期。finally 执行证明本链结束，不证明整个页面已没有任务。

监听和计时器应在完成的所有路径清理。once 监听只在事件发生后自动移除，正常成功但从未取消时仍可能留下；在 finally 中移除才能确定释放。清理函数最好幂等，使重复调用不会产生额外错误。

## 原错误与清理错误如何报告

资源清理失败覆盖原失败，是标准链传播行为，但业务可能希望保留两者。例如下载失败后写日志也失败，可以用 AggregateError 或带 cause 的错误结构记录，而不是静默丢失根因。选择报告方式时说明主失败和附加失败，不把内部细节直接展示给用户。

同步 try/finally 的 return 也会覆盖原 return，async 清理还涉及等待。不要把语言 finally 与 Promise.finally 的所有语法规则混用；它们有相似目的，但参数和返回值处理不同，依照当前使用的接口实验。

## 什么时候不用finally

若某一步失败需要业务恢复，使用 catch；若某一步成功需要转换，使用 then 或 await。finally 不适合从数据库读取新业务数据作为返回，也不适合不加限制地重试。清理应尽量短、可预测，并且不创建无人管理的新长期任务。

有些资源有专用作用域管理协议，优先使用它们；Promise.finally 仍可负责异步操作生命周期内的计时器、监听和 UI 归属。但网络写入是否回滚不能靠 finally 保证，需要服务端事务和幂等。

## 练习与验收

将 cleanup 改为拒绝，确认下游原因改变；然后保留原失败作为 cause，输出允许诊断的信息。为一个可取消等待封装清理函数，测试成功、失败、取消均只清理一次。验收能解释五个输出，区分清理与恢复，并指出为什么遗漏 return 会使异步清理提前结束。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/finally) · [阶段](./index.md) · [路线](../index.md)。

[上一课：catch：恢复、转换与重新抛出](./07-catch恢复.md) · [下一课：Promise.resolve：采用结果与身份](../02-采用与调度/09-resolve同化.md)
