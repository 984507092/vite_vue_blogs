---
title: "Promise：状态、反应与值传播"
description: "沿状态与新链追踪 Promise 采用、反应调度、返回值和错误恢复。"
track: javascript
stage: 03-模块与异步
order: 34
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/then
---

# Promise：状态、反应与值传播

<MechanismDiagram id="promise-first-notification-lock" title="首次通知锁与最终结算是两层状态" />

**读图：** 左列是某次 thenable 调用自己的 called 保护，首次成功或失败通知先占用决定权，后续通知与调用后抛错不再改写这次决定。右列说明成功通知的值还会递归采用：如果它是 pending Promise，外层仍 pending，但已经不能被同一次调用随后发出的 reject 抢走。外部构造器 resolve/reject 的首次决定锁与每层 thenable 的 called 也应分开管理，不能只用最终 state===pending 作为全部保护条件。

<MechanismDiagram id="promise-child-chain-resolution" title="Promise 链：回调结果决定新子链" />

**读图：** 调用 then 会立即返回新子链，上游结算后再异步运行对应处理器。处理器返回普通值使子链成功，返回 Promise 或 thenable 则采用最终结果，抛错则拒绝子链。下游继续处理这个新结果，不会把上游改写。图中的三条分支按回调实际结果选择，缺失处理器则透传原值或原拒绝原因。

Promise 表示一项工作将来会得到的结果，以及结果确定后要运行的反应。它不是线程，也不自动发网络请求。前置是函数、调用栈与异常。本课解决两个实际问题：如何按顺序组合异步工作，如何保证每个失败属于一条可等待的链。

## 状态与解析方向需要分开

Promise 最终成为 fulfilled 或 rejected，等待期间为 pending，结算后不能改写。构造器的 executor 立即同步执行；通过 then 登记的处理器才按微任务机制运行。把昂贵循环放进 executor 仍会阻塞当前线程，外面套 Promise 不会使计算自动进入后台。

resolve 的含义比“立即成功”宽。传普通值通常可确定成功结果；传另一个 Promise 或 thenable，要采用对方的结果。这时本实例可能仍 pending，但采用方向已经锁定，后来的 reject 不能抢走决定权。因此 resolved 不应在所有语境里都被当作 fulfilled 的同义词。

thenable 是具有可调用 then 的对象或函数。兼容它使不同异步库可以组合，也意味着读取 then 可能执行 getter。原生解析要处理读取异常、重复通知、调用抛错。业务优先组合公开接口，不读取内部状态，也不要手动调用未知 then 来假装等价于原生解析。

## 实验一：同步前缀与反应

保存为 promise-flow.mjs，运行 node promise-flow.mjs：

```js
const events = [];
const original = new Promise(resolve => {
  events.push('executor');
  resolve(2);
  resolve(99);
});
const next = original.then(value => {
  events.push('then');
  return value + 1;
});
events.push('sync');
console.log(await next);
console.log(events.join(' -> '));
console.log(await original);
```

输出 3、executor -> sync -> then、2。executor 在构造器返回前运行；then 回调不会插进当前同步代码中间。第二次 resolve 被忽略。original 仍为 2，next 是结果为 3 的新 Promise。转换不原地改变上游，使同一结果可以被多个消费者独立使用。

这里 await 仅用于观察，反应本身由 then 登记。顶层 await 需要支持模块的环境；不要复制到普通脚本后，把语法错误归咎于 Promise。每个实验统一保存为 .mjs，便于比较预期行为。

## then 的四条值传播规则

每个 then 返回新 Promise。对应处理器返回普通值，下游采用它；返回 Promise 或 thenable，下游等待并采用；处理器抛异常，下游拒绝；缺少相应处理器，上游结果继续传递。拒绝处理器也是普通回调，返回默认值意味着恢复成成功。

读取配置失败后 catch 返回默认配置，下游就按成功处理。如果只记录后交给调用者，应重新抛出。不能把所有错误转成空数组，又期待界面知道请求失败。空结果、取消、权限错误和程序缺陷具有不同业务含义，恢复策略应据此选择。

finally 用于清理，通常保留原成功值或拒绝原因。它不接收原结果参数，返回普通值不会覆盖原结果；但清理抛错或返回最终拒绝的 Promise，会使下游拒绝。资源清理也可能失败，需要定义错误报告职责。

保存为 promise-errors.mjs，运行 node promise-errors.mjs：

```js
const recovered = Promise.reject(new Error('文件不存在'))
  .catch(error => ({ title: '默认配置', reason: error.message }));
console.log((await recovered).title);
console.log(await Promise.resolve(7).finally(() => 100));
try {
  await Promise.resolve(7).finally(() => {
    throw new Error('清理失败');
  });
} catch (error) {
  console.log(error.message);
}
```

依次输出默认配置、7、清理失败。将最后的 finally 改为返回 Promise.reject 也会拒绝。这个实验把“恢复”与“只做清理”区分开，而不是靠方法名猜结果。

## 遗漏 return 为何提前成功

在 then 中启动异步工作却不 return，下游只知道回调返回了 undefined。它不会扫描回调里创建的其他 Promise。于是保存尚未完成就提示成功，内部失败又成为无人处理的拒绝。应返回后续 Promise，或使用 async 回调并 await 它。

new Promise 的 executor 返回值通常被忽略。给 executor 加 async，async 自身返回的 Promise 与外层是不同对象；await 后抛错可能只拒绝内部 Promise，外层永远 pending。已有异步 API 直接组合，适配传统回调 API 才常需要构造器。

刻意不等待的后台工作也需要所有者：显式处理拒绝，记录任务标识，并定义组件销毁或进程退出行为。“不关心返回值”不意味着错误和资源可以无人管理。未处理拒绝的宿主默认行为也不能代替业务清理。

## 实验二：采用尚未完成的结果

保存为 promise-adoption.mjs，运行 node promise-adoption.mjs：

```js
let finish;
const pending = new Promise(resolve => { finish = resolve; });
const adopted = new Promise((resolve, reject) => {
  resolve(pending);
  reject(new Error('不能抢占'));
});
finish('采用完成');
console.log(await adopted);
```

输出采用完成。resolve(pending) 后采用方向锁定，尽管 pending 尚未完成，reject 也不能改变它。手写代码若只用 state === 'pending' 判断是否接受 reject，就会出错。后续手写课把“首次决定”与“最终结算”分开保存。

采用结果不等于取消底层工作。Promise.race 超时后请求仍可能运行；页面离开后回调仍可能写旧状态。取消、超时、幂等和并发上限属于独立协议，不能指望一个 catch 自动撤回副作用。Promise 描述完成，不负责事务回滚。

## 调试与实际应用

读文件、请求数据、等待用户选择可以返回 Promise，给消费者一致的完成接口；同步纯转换不必硬包一层。调试时画出每个 then 返回的新链，标明处理器 return 什么，以及哪个 catch 接哪条拒绝，比仅打印函数名更容易找到脱链。

不要为“并行”把所有工作同时启动：依赖关系要求顺序，独立任务又需要考虑服务限额。Promise 的组合方法在下一课讲解，但组合能否可靠，首先取决于这里每一步返回与错误传播是否正确。

## 两个处理器与后接catch的区别

then(success, failure) 的第二个参数处理上游拒绝，不处理同一次 success 回调新抛出的错误；新错误属于 then 返回的子链，需要后续 catch 接收。把失败处理放在哪里，会改变它的责任范围。可以令 success 抛出固定异常，在第二个参数和后接 catch 分别记录，验证只有后者接收。

恢复成功后仍可继续转换，也可能再次失败。链不是一个永久的成功或失败通道，而是每一步根据返回值建立新结果。画出每个节点与错误所属边，能够避免把一个很早的失败回调误当覆盖全部流程。

## 练习与验收

将读取配置、转换字段、保存结果写成三步链，用可控 Promise 暂停保存，证明最终成功不提前出现。测试上游失败、转换抛错、保存拒绝和清理失败。验收能解释三个实验，指出 executor 同步、反应异步、采用锁定与错误恢复，不把 Promise 描述为创建线程，也不把未返回的工作算作链已完成。

官方核验日 2026-12-04。[Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) · [then](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/then) · [阶段](./index) · [路线](../index)。

[上一课：错误处理：类型、传播、cause与资源清理](./33-错误与异常.md) · [下一课：Promise组合：all、allSettled、race与any](./35-Promise并发组合.md)

