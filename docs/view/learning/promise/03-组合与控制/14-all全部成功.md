---
title: "Promise.all：顺序、失败与空集合"
description: "按输入顺序聚合独立结果，理解尽早拒绝与在途任务仍会执行。"
track: promise
stage: 03-组合与控制
order: 14
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all
---

<MechanismDiagram id="promise-combinators" title="四种 Promise 组合器怎样选择终态" />

**读图：** 四格是对同一组异步结果的不同组合契约。all 等全部成功，任一拒绝就拒绝；allSettled 等全部终态并记录每项状态；race 接受首个结算，不论成功或拒绝；any 接受首个成功，全部拒绝时产生 AggregateError。数组输出或聚合错误原因按输入顺序关联，不能按完成先后误配业务。组合器接收已有结果时，不会替你限制任务启动或取消其他在途工作。

# Promise.all：顺序、失败与空集合

<MechanismDiagram id="promise-all-indexed-aggregation" title="Promise.all：计数与输入索引分别保存" />

**读图：** 左列枚举输入并为每项保存稳定索引，采用每项结果后登记成功与失败处理器。右列中不同项可按任意顺序完成，成功时写回原索引位置并递减剩余计数，全部成功后交付数组；首次拒绝则让聚合结果拒绝，但不会自动取消其他任务。实现还必须正确处理空输入、迭代抛错与 thenable 重复通知，不能只在最后一个索引回调里返回结果。

同时读取用户信息与分类，只有两者都成功才能渲染，这适合 Promise.all。前置是链采用与独立任务。本课重点是输入顺序、尽早拒绝和工作启动的区别，不把“并行等待”误说成自动限流或事务。

## all聚合一个可迭代输入

all 接受可迭代对象，每项会按 Promise 采用规则处理，可以是普通值、Promise 或 thenable。全部成功后，结果数组按输入位置保存，不按完成先后排列。空输入成功为空数组，但用户 then 仍按异步规则执行。

任一项拒绝，整体会拒绝为首先导致整体拒绝的原因。这不意味着其他任务停止，也不意味着已经成功的外部写入撤销。all 只是结果聚合器，不是取消器或数据库事务。

## 受控实验：乱序完成仍按输入排列

保存为 all.mjs，运行 node all.mjs：

```js
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
const first = deferred();
const second = deferred();
const grouped = Promise.all([first.promise, second.promise, 3]);
second.resolve('second');
first.resolve('first');
console.log(await grouped);
console.log(await Promise.all([]));
const reason = new Error('failed');
try { await Promise.all([1, Promise.reject(reason)]); }
catch (error) { console.log(error === reason); }
```

预期数组为 first、second、3，随后空数组，再 true。第二项先完成不改变位置，适合把结果与已知输入下标对应。真实列表最好同时保留业务 id，避免展示排序改变后把下标当永久标识。

## all不负责启动控制

表达式 Promise.all(urls.map(fetchItem)) 在执行 map 时已经调用所有工厂。若数组有一万项，网络和内存压力在 all 等待之前就产生。将结果分批 await 也不能倒回已启动工作。

需要控制数量时，保存尚未调用的任务函数，由并发池领取；需要严格依赖时顺序 await。all 适合数量可控且真正独立的任务，不应为了节省等待时间把事务步骤无条件并发。

## 尽早拒绝后的资源

all 在一个任务失败时让调用者尽快知道，但其他请求仍可能完成，甚至产生写入副作用。可以共享 AbortController，在决定放弃时通知协作任务取消；即便如此，服务端已经完成的写也不能靠 abort 回滚。

如果需要等待所有任务做清理后再返回失败，可在任务层完成 finally，并选择 allSettled 收集或自定义控制流。所谓“尽早失败”与“所有在途工作已结束”是不同完成条件，接口应说明哪一个被承诺。

## 同步迭代也可能失败

输入不是可迭代对象，或者迭代器取值时抛错，all 会返回拒绝结果。这是聚合过程错误，不是某个异步项的业务失败。不要假设 all 的错误只能来自网络；输入构造、then getter 与迭代协议也能执行代码。

数组中的普通对象不会被递归遍历。若项是 {task:promise}，all 把普通对象当成功值，不自动等待 task。先选出实际异步结果再组合，避免外层成功时内部工作尚未完成。

## 结果设计与类型

多个固定任务可以解构结果，但解构顺序要与输入一致。任务列表动态生成时，映射为 {id,result} 更稳妥。不要通过忽略异常让 all “全成功”，却丢掉哪项失败的信息；若希望部分成功，直接选择 allSettled 的结果协议。

每项 catch 返回默认值会改变 all 看到的状态，这可以是有意恢复，也可能隐藏错误。恢复策略应在对应项边界明确，不在所有任务上套同样的空对象。测试需要验证最终结构、错误身份和在途资源，而不仅检查数组长度。

## 练习与验收

增加一个先失败、另一个稍后记录日志的任务，证明 all 拒绝后后者仍运行。把输入改成普通对象，观察拒绝；再用自定义 iterable 模拟迭代时错误。验收能解释结果顺序、空集合、尽早拒绝与取消差别，并指出为什么 map 先启动全部任务不算并发限制。

官方资料核验日 2026-12-04。[参考原文](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all) · [阶段](./index.md) · [路线](../index.md)。

[上一课：await运算符：暂停范围与依赖顺序](../02-采用与调度/13-await运算符.md) · [下一课：Promise.allSettled：记录每项结果](./15-allSettled收集.md)
