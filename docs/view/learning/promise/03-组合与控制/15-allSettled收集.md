---
title: "Promise.allSettled：记录每项结果"
description: "设计批量任务报告，保留输入关联并区分单项失败与聚合过程失败。"
track: promise
stage: 03-组合与控制
order: 15
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled
---

<MechanismDiagram id="promise-combinators" title="四种 Promise 组合器怎样选择终态" />

**读图：** 四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。

# Promise.allSettled：记录每项结果

批量导入十份资料，九份成功一份失败，也需要给用户完整报告，不能让第一处错误遮住其余结果。前置是 all。本课用 allSettled 收集每项终态，同时保留业务关联和重试边界。

## 返回的是结果记录

allSettled 等待所有输入项结算，然后按输入顺序返回记录。成功记录包含 status: fulfilled 与 value，失败记录包含 status: rejected 与 reason。它不会把单项拒绝改成普通成功数据，而是把“结果状态”显式存入报告。

聚合 Promise 在正常迭代且所有项最终结算时成功；如果某项永远 pending，整体也不完成。输入迭代过程本身出错仍可能使聚合拒绝，所以“allSettled 永不失败”是过度简化。还要为无法结束的工作提供截止时间。

## 实验：保留输入关联

保存为 settled.mjs，运行 node settled.mjs：

```js
const jobs = [
  { id: 'intro', run: () => Promise.resolve('已导入') },
  { id: 'broken', run: () => Promise.reject(new Error('格式错误')) },
  { id: 'plain', run: () => '同步结果' },
];
const outcomes = await Promise.allSettled(jobs.map(job =>
  Promise.resolve().then(job.run)));
const report = outcomes.map((outcome, index) => outcome.status === 'fulfilled'
  ? { id: jobs[index].id, ok: true, value: outcome.value }
  : { id: jobs[index].id, ok: false, message: outcome.reason.message });
console.log(report);
console.log(await Promise.allSettled([]));
```

预期 intro 与 plain 为成功，broken 为失败并携带格式错误，最后空数组。Promise.resolve().then(job.run) 把工厂的同步抛错也纳入结果，避免 map 在中途直接抛出而尚未调用 allSettled。任务仍在 map 时全部启动，不具有限流效果。

## 为什么不用每项catch吞掉

可以为每项 catch 返回特制对象，但容易与正常业务对象撞形状，或忘记错误身份。allSettled 提供稳定判别字段，消费者先检查 status 再读 value 或 reason，不对失败记录访问不存在的 value。

若应用需要 {ok,value,error}，可以在边界映射，但不要让内部多个层同时引入相互不兼容的状态格式。报告只展示允许公开的消息，原始 reason 可能含堆栈、路径或输入内容，不应直接 JSON 输出给最终用户。

## 等待全部的代价

allSettled 不提供尽早返回，最慢项决定完成时间。对于不受控任务，先用截止包装让每项具备明确结束条件。取消时要说明是停止剩余导入，还是把未开始项报告为取消；已经完成的写入需要业务补偿，不会因报告出现失败而自动撤销。

大量任务还需要并发池，否则所有任务同时启动可能使系统更慢。可以让池返回每项结果记录，再生成报告；或者按资源约束分批。选择与请求数、服务限额和用户反馈有关，不只看 API 名字。

## 部分成功后的重试

重试应只选择可重试失败项，保留稳定 id 与幂等键。格式错误不能靠再次请求修复，写入超时也可能已经成功，需要服务端查询或幂等协议。不要把所有 rejected 统一重试三次。

报告应说明成功项、失败项和未执行项，避免用户重复提交全部任务。若允许继续操作，状态需要持久记录还是仅本次内存，也应明确。Promise 结果是瞬时执行证据，不天然等于可恢复任务系统。

## 组合器在项目中的实现

课程类可将每项成功与失败转换成记录，再用 CoursePromise.all 等待所有记录。前提是两种处理器都返回普通记录，使原单项拒绝不会继续拒绝聚合链。这个组合方式建立在 then 与解析过程正确之上。

但静态 allSettled 不属于 A+。官方 872 项测试不证明它的空输入、顺序或原生子类行为；项目单测另外检查常规组合契约。报告范围分开，才能知道未来修改哪部分需要重跑什么。

## 练习与验收

把一项工厂改成同步 throw，确认报告仍包含其他项。增加一个受控 pending 项，验证报告直到它结束才完成。设计只对临时只读错误重试的筛选，保留输入 id。验收能区分单项失败与聚合失败、等待全部与尽早拒绝，并说明返回报告不会自动实现事务。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Promise.all：顺序、失败与空集合](./14-all全部成功.md) · [下一课：Promise.race：最早结算者](./16-race竞争.md)
