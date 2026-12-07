---
title: "手写Promise：解析过程、微任务与自循环"
description: "阅读教学 Promise 的锁定、采用、微任务和组合源码，用边界测试解释实现。"
track: javascript
stage: 07-手写与项目
order: 65
date: 2026-12-04
sources:
  - https://promisesaplus.com/
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
---

# 手写Promise：解析过程、微任务与自循环

<MechanismDiagram id="promise-first-notification-lock" title="首次通知锁与最终结算是两层状态" />

**读图：** 左列是某次 thenable 调用自己的 called 保护，首次成功或失败通知先占用决定权，后续通知与调用后抛错不再改写这次决定。右列说明成功通知的值还会递归采用：如果它是 pending Promise，外层仍 pending，但已经不能被同一次调用随后发出的 reject 抢走。外部构造器 resolve/reject 的首次决定锁与每层 thenable 的 called 也应分开管理，不能只用最终 state===pending 作为全部保护条件。

<MechanismDiagram id="promise-resolution-read-once" title="A+解析：身份、类型与一次性读取then" />

**读图：** 图从解析子 Promise 与返回值 x 的关系开始，先排除直接自解析。x 为普通值时成功交付；为对象或函数时只读取一次 then，getter 抛错就拒绝，非函数 then 则仍把 x 作为普通值交付。可调用 then 必须以 x 为接收者调用，并进入带首次通知保护的采用过程。这里讲 A+ 的互操作核心，不规定原生 Promise 的全部构造器、微任务和组合器行为；旧手写代码也需要逐项检查，图本身不证明它已经通过官方测试。

本课把原生 Promise 的关键规则落实为源码。前置是闭包、错误、微任务和 thenable。目标是解释每层职责，通过失败用例识别常见简版错误。项目提供独立的 LearningPromise，不覆盖全局原生 Promise，也不宣称完整实现 ECMAScript。

## 源码与最短运行路径

[下载 JavaScript 实验项目](/learning/javascript-lab.zip)，解压进入 javascript-lab。实现位于 src/promise.mjs，测试位于 test/core.test.mjs。需要 Node.js 22 或更高版本，无第三方运行依赖。执行 npm test 运行工具测试；下面另存为 promise-lab.mjs，用 node promise-lab.mjs 运行。

```js
import { LearningPromise } from './src/promise.mjs';
const events = [];
const original = new LearningPromise(resolve => {
  events.push('executor');
  resolve({ then(fulfill, reject) { fulfill(3); reject('忽略'); } });
});
const next = original.then(value => {
  events.push('then');
  return value + 1;
});
events.push('sync');
console.log(await next, events.join(' -> '));
let cycle;
cycle = LearningPromise.resolve(1).then(() => cycle);
try { await cycle; } catch (error) { console.log(error.name); }
```

输出 4 executor -> sync -> then，然后 TypeError。原生 await 可以采用自定义 thenable，说明接口能组合，但不能据此证明内部时序与原生完全相同，更不能声称通过完整标准套件。

## 第一层：首次决定与最终结算

实例保存 state、value 与等待处理器。executor 同步执行，异常交给 reject。内部 settle 只负责 pending 变为 fulfilled 或 rejected，并通知处理器；resolve 负责解析输入。二者分开，才能避免把“收到一个值”直接等同“最终成功”。

locked 记录外部首次 resolve/reject 已决定方向。resolve(pendingThenable) 后 state 可能还 pending，但 locked 已为真，后续 reject 必须忽略。只检查 state，会让等待采用期间的 reject 抢占。这是常见简版成功示例不容易暴露的缺陷。

可以构造可控 thenable：先交给 resolve，再立刻 reject，最后完成 thenable。预期采用最初结果。这样的测试比等待固定毫秒更稳定，也明确定位到解析锁定，而不是靠定时器运气碰到执行顺序。

## 第二层：采用过程的输入边界

adopt 首先检查待解析实例与输入是否相同，自身解析要拒绝，否则链无限等待。对象或函数可能有 then，读取一次并捕获 getter 异常；若结果可调用，以输入对象作为 this 调用。读取一次重要，因为 getter 可能有副作用或每次返回不同结果。

thenable 可能重复通知成功和失败，甚至先成功后抛错。采用过程用本次调用的 settled 标记，只让首次通知决定结果；后来的通知和调用异常不能推翻。成功通知的值仍可能是 thenable，要继续采用，不能直接当普通成功值保存。

settled 与构造器 locked 不重复：前者约束某次 thenable 的通知，后者约束外部调用方对一个实例的决定。删除不同标记会造成不同故障。读源码时按边界命名职责，而不是用一个布尔值承担所有状态。

当前教学实现同步调用 thenable 的 then，深链也使用递归；原生 Promise 的采用还涉及规范任务调度，因此某些顺序和极深链行为有差异。网络 JSON 通常没有可执行 then，但不可信代码对象可以产生任意副作用。Promise 解析不是代码沙箱，也不提供通用资源隔离。

## 第三层：then 为何返回新链

then 在原实例登记成功和失败回调，同时创建子 Promise，保存子链 resolve/reject。原实例结算后，flush 取出等待项，用 queueMicrotask 安排。结算后再登记也应异步执行，不能因为“已有结果”就同步回调。

处理器存在时，结果交给子链 resolve 再次采用；抛错交给子链 reject。处理器缺失时，成功值或拒绝原因透传。每个 then 独立转换，不修改上游。回调返回子链自身时，解析层识别循环并拒绝。

flush 取出当前 handlers，避免同一项反复调度；后续新登记通过下一次 flush 处理。实现要分清登记、结算和调度，而不是看到数组就认为 Promise 完成。测试需要覆盖结算前登记与结算后登记，两条路径都符合异步契约。

## 第四层：组合建立在采用之上

静态 resolve 接受普通值或 thenable，已有 LearningPromise 可直接返回；reject 构造拒绝结果。all 按输入下标写结果，而不是完成顺序 push；空输入解析为空数组，任一拒绝使整体拒绝，但不会取消其他工作。

finally 借助 then：先等待清理结果，再恢复原成功值或重新抛出原错误。若清理自身拒绝，下游采用清理错误。只调用清理后返回 undefined，会丢原结果；调用却不等待，又会遗失异步清理。组合函数的正确性依赖解析层，不是每个静态方法独立发明规则。

项目未补齐 race、any、allSettled、子类 species 与宿主拒绝追踪，也未运行完整 Promises/A+ 套件。Promises/A+ 主要约束 then 和解析，与 ECMAScript 全部 Promise 能力不是相同范围。交付证据应明确实际测试内容，不把 await 成功一次当作标准合规。

## 用失败定位实现层

同步 then 会使顺序测试失败；未锁定会让后续 reject 抢占；读取 getter 未捕获可能使链丢错；未透传缺省处理器会改变错误链。每个现象应能对应到具体层，而不是加一个最外层 catch 吞掉所有问题。

先读断言，再沿代码走输入。为 getter 抛错、先通知后抛错、嵌套采用与 finally 拒绝增加测试。使用可控完成函数和显式等待，不通过任意长 timer 等输出。任意恶意采用环或极深递归仍可能耗尽资源，本实现没有隔离不可信程序的能力。

## 比较采用时机的具体差异

下面另存为 adoption-order.mjs，在实验项目目录运行 node adoption-order.mjs。两者的 then 反应都异步，但自定义类同步调用 thenable 的 then，原生则在采用任务中调用，所以不能只用一次成功结果证明时序兼容。

```js
import { LearningPromise } from './src/promise.mjs';
async function trace(PromiseType) {
  const events = [];
  const result = new PromiseType(resolve => {
    events.push('executor');
    resolve({ then(done) { events.push('adopt'); done(1); } });
  });
  const finished = result.then(() => events.push('reaction'));
  events.push('sync');
  await finished;
  return events.join(' -> ');
}
console.log(await trace(LearningPromise));
console.log(await trace(Promise));
```

第一行是 executor -> adopt -> sync -> reaction，第二行是 executor -> sync -> adopt -> reaction。这种差异会影响有副作用的 thenable。若继续追求标准一致，需要按规范拆出采用任务并重新检查全部顺序；不能只把所有调用粗暴放到微任务，就假定组合、异常和锁定仍然正确。本课保留差异并用实验展示，因为清楚实现边界本身就是交付的一部分。

## 练习与验收

画出 original、next 和 cycle 的状态与连接。故意把 queueMicrotask 改同步，再移除 locked，分别观察哪个测试失败，完成后恢复。给 all 增加乱序完成与空输入测试，为 finally 增加异步拒绝。验收能说明 locked、settled、state 的不同职责，解释回调返回值为何再次采用，以及教学实现与原生时序的具体差距。生产使用内建 Promise，手写用于理解契约和保护分支。

官方核验日 2026-12-04。[Promises/A+](https://promisesaplus.com/) · [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) · [阶段](./index) · [路线](../index)。

[上一课：规范与测试：自动检查和可维护契约](../06-性能与工程/64-规范与测试工程.md) · [下一课：手写深拷贝：类型分派与共享图](./66-手写深拷贝.md)

