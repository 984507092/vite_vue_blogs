---
title: "Promise.any：首个成功与AggregateError"
description: "验证失败不抢占成功、全失败原因顺序和镜像请求的资源成本。"
track: promise
stage: 03-组合与控制
order: 17
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any
---

<MechanismDiagram id="promise-combinators" title="四种 Promise 组合器怎样选择终态" />

**读图：** 四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。

# Promise.any：首个成功与AggregateError

多个只读镜像中，只要一个返回有效结果就继续，而早到的失败不应抢走成功机会，这适合 Promise.any。前置是 race 与拒绝原因。本课独立说明首个成功、全失败聚合和结果顺序，避免把 any 当成“忽略所有错误”。

## any只在成功时提前完成

输入项通过采用规则处理，任一成功使整体成功。某项拒绝只记录原因，不立即结束；直到所有项拒绝，整体以 AggregateError 拒绝。空输入也没有成功候选，因此拒绝，并且 errors 为空数组。

AggregateError.errors 按输入顺序排列，不按失败先后。这便于与请求来源对应，但动态任务仍应保留业务 id。Error 的 message 不能代替结构化原因列表，用户反馈可以摘要，内部诊断要保留允许的信息。

## 实验：失败不会抢占成功

保存为 any.mjs，运行 node any.mjs：

```js
console.log(await Promise.any([
  Promise.reject(new Error('镜像一失败')),
  Promise.resolve('镜像二有效结果'),
]));
const first = new Error('first input');
const second = new Error('second input');
try {
  await Promise.any([Promise.reject(first), Promise.reject(second)]);
} catch (error) {
  console.log(error instanceof AggregateError);
  console.log(error.errors[0] === first, error.errors[1] === second);
}
try {
  await Promise.any([]);
} catch (error) {
  console.log('empty errors:', error.errors.length);
}
```

输出镜像二有效结果、true、true true、empty errors: 0。如果是 race，第一项拒绝可能直接使整体失败。any 的含义是满足“有一个成功”，而不是接受最先结算。

## 有效成功要先经过校验

Fetch 对 HTTP 404 通常仍履行一个 Response，若直接 any(fetch(...))，404 也可能被视为成功候选。应该在每个任务内部检查 HTTP 状态、响应类型与结构，校验通过后才返回业务结果；不合格响应明确拒绝。

“最快”不能代替可信来源。镜像内容可能有版本差异，需验证完整性、版本或来源权限。若业务要求多个来源一致，any 不适用，应等待并比较。API 选择应来自成功条件，而不是见到多个请求就找一个组合器。

## 其他候选仍继续工作

一个成功后，其他请求不会自动取消。可共享或分别管理 AbortController，在选出结果后通知其余只读任务停止，并在 finally 清理。外部服务可能已经接收请求，取消也有滞后，资源预算仍要限制。

同时启动过多镜像会放大流量，也可能触发速率限制。可以错峰启动备用源，或先请求主要源，超过合理时间再添加候选。这样的策略属于调度层，any 只负责已经提供的结果，不替你控制启动。

## 全失败如何报告

AggregateError 可能包含不同类型原因：网络错误、取消、无权限、解析失败。不要对外逐项打印敏感堆栈，也不要统一改成“网络不好”掩盖结构错误。按稳定分类给用户建议，内部保存有限诊断。

重试前判断错误是否可恢复。多个镜像都无权限，重复请求无意义；用户主动取消后也不应再启动备份。对写操作使用 any 不会防止重复副作用，不能把只有一个返回成功当作只执行了一次。

## 与项目实现和A+范围

教学 CoursePromise.any 维护剩余失败数与下标原因数组，成功时调用整体 resolve，失败计数降为零时构造 AggregateError。空输入直接拒绝，但处理器仍按异步规则观察。这些分支有项目单测。

any 不是 A+ 规范的一部分，872 项官方用例不会覆盖它。更完整 ES 行为还有构造器泛型与迭代器细节，项目不作全覆盖承诺。日常使用内建 Promise.any，手写主要帮助理解选择与失败计数。

## 聚合原因不是自动重试列表

AggregateError.errors 记录失败，不代表每项都值得重试。用户取消、参数错误和权限拒绝通常应立即结束；临时网络错误也要受次数与总截止时间约束。保留原因类型和输入标识，才能避免把所有失败都变成同一种重试。

对只读镜像可在一个成功后协作取消其他任务，但成功记录应包含来源与版本。若两个来源返回不一致数据，any 不负责选出权威版本；成功条件还需应用校验。测试可让最快候选结构错误，确认它拒绝后另一项有效结果仍能完成。

## 练习与验收

让第二个输入先拒绝、第一项最后拒绝，验证 errors 仍按输入排列。再设计两个候选，一个 HTTP 成功但结构错误，一个结构有效，先校验后交给 any。验收能解释空输入为什么拒绝，以及 any、race、all 三者分别表达哪种成功条件。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/any) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Promise.race：最早结算者](./16-race竞争.md) · [下一课：取消与超时：AbortSignal和截止时间](./18-取消与超时.md)
