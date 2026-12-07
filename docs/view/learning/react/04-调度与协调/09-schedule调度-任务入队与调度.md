---
title: "schedule调度——任务入队与调度"
description: "React 源码系列第 9 篇：schedule调度——任务入队与调度。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/9. schedule调度——任务入队与调度.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# schedule调度——任务入队与调度

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

> **来源说明**：本页整理自用户提供的本地资料「9. schedule调度——任务入队与调度.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在前面的内容中，我们已经分析了 React 更新是如何通过 scheduleUpdateOnFiber 和 ensureRootIsScheduled 生成调度任务的。到这里，React 会根据优先级判断当前任务是同步执行，还是进入异步并发模式。

当任务被判定为异步更新时，就会交由 Scheduler 调度器来管理。这一步的核心函数就是：

```js
scheduleCallback(
  schedulerPriorityLevel,
  performConcurrentWorkOnRoot.bind(null, root)
);
```

从这行代码开始，React 内部的更新逻辑会正式交接给 Scheduler，由它负责创建、维护和调度任务。换句话说，这里是从任务生成过渡到任务调度的关键分水岭。

本篇我们就来深入解析 scheduleCallback 的实现，看看 Scheduler 是如何根据不同优先级分配任务的超时时间、存储到任务队列，并最终驱动更新执行的。

## scheduleCallback

scheduleCallback 实际对应的是 Scheduler.js 中的 unstable_scheduleCallback。在深入源码之前，我们先来看一下该文件中定义的一些全局变量：

```js
var IMMEDIATE_PRIORITY_TIMEOUT = -1;
var USER_BLOCKING_PRIORITY_TIMEOUT = 250;
var NORMAL_PRIORITY_TIMEOUT = 5000;
var LOW_PRIORITY_TIMEOUT = 10000;
var IDLE_PRIORITY_TIMEOUT = maxSigned31BitInt;

var taskQueue = [];
var timerQueue = [];
```

这五个超时时间常量定义了不同优先级任务的最大等待时间。IMMEDIATE_PRIORITY_TIMEOUT 为 -1 表示立即执行无延迟，USER_BLOCKING_PRIORITY_TIMEOUT 为 250ms 用于对交互敏感的任务，NORMAL_PRIORITY_TIMEOUT 为 5000ms 用于普通任务，LOW_PRIORITY_TIMEOUT 为 10000ms 用于低优先级任务，IDLE_PRIORITY_TIMEOUT 为最大整数表示空闲优先级理论上永不超时仅在系统空闲时执行。

Scheduler 内部维护了两个最小堆结构的队列。taskQueue 存放已过期的任务按照过期时间排序，timerQueue 存放未过期的任务等到过期后再移入 taskQueue 执行。

Scheduler 的调度流程如下图所示：

![20260116095546](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116095546.png)

这种双队列的设计让调度器既能保证用户体验又能合理分配系统资源。高优先级的任务会被立即提取出来执行从而确保用户交互能够在第一时间得到响应，低优先级的任务会被推迟到空闲时间再处理。同时如果某些低优先级任务等待时间过长超过了设定的超时时间，它们会被提升到过期队列 taskQueue 中优先处理从而确保最终一定能执行，避免任务饿死。

### unstable_scheduleCallback

接下来我们从 `unstable_scheduleCallback` 函数开始看起，这个函数是调度的开始：

```ts
function unstable_scheduleCallback(priorityLevel, callback, options) {
  var currentTime = getCurrentTime();

  var startTime;
  if (typeof options === "object" && options !== null) {
    var delay = options.delay;
    if (typeof delay === "number" && delay > 0) {
      startTime = currentTime + delay;
    } else {
      startTime = currentTime;
    }
  } else {
    startTime = currentTime;
  }

  var timeout;
  switch (priorityLevel) {
    case ImmediatePriority:
      timeout = IMMEDIATE_PRIORITY_TIMEOUT;
      break;
    case UserBlockingPriority:
      timeout = USER_BLOCKING_PRIORITY_TIMEOUT;
      break;
    case IdlePriority:
      timeout = IDLE_PRIORITY_TIMEOUT;
      break;
    case LowPriority:
      timeout = LOW_PRIORITY_TIMEOUT;
      break;
    case NormalPriority:
    default:
      timeout = NORMAL_PRIORITY_TIMEOUT;
      break;
  }

  var expirationTime = startTime + timeout;

  var newTask = {
    id: taskIdCounter++,
    callback,
    priorityLevel,
    startTime,
    expirationTime,
    sortIndex: -1,
  };

  if (startTime > currentTime) {
    newTask.sortIndex = startTime;
    push(timerQueue, newTask);

    if (peek(taskQueue) === null && newTask === peek(timerQueue)) {
      if (isHostTimeoutScheduled) {
        cancelHostTimeout();
      } else {
        isHostTimeoutScheduled = true;
      }
      requestHostTimeout(handleTimeout, startTime - currentTime);
    }
  } else {
    newTask.sortIndex = expirationTime;
    push(taskQueue, newTask);
    if (!isHostCallbackScheduled && !isPerformingWork) {
      isHostCallbackScheduled = true;
      requestHostCallback(flushWork);
    }
  }

  return newTask;
}
```

unstable_scheduleCallback 是 Scheduler 调度的入口函数，它接收三个参数：priorityLevel（任务优先级）、callback（任务回调函数）和 options（可选参数）。

函数执行流程如下图所示：

![20260116095634](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116095634.png)

React 会根据任务类型来分配优先级，比如用户交互通常是 UserBlockingPriority，而后台数据处理则可能是 LowPriority 或 IdlePriority。如果传入了 delay，任务的 startTime 会被设置为 currentTime + delay 成为延迟任务先进入 timerQueue 等待。否则任务会立即进入 taskQueue 并通过 requestHostCallback 安排调度。

### startTime

startTime 表示任务的计划开始时间。如果传入了 delay 参数，startTime = currentTime + delay 表示延迟任务。否则 startTime = currentTime 表示立即任务。需要注意的是，startTime 仅仅是任务的计划时间点并不意味着任务会立刻执行，即便是立即开始的任务也只是进入调度队列等待统一的调度机制来安排执行。

### timeout

在 React 的调度机制中，任务是可被打断的。低优先级任务执行时如果有高优先级任务到来就会被中断，但任务也不能无限期地被打断否则可能永远得不到执行。为了解决这个问题，React 为不同优先级的任务设置了对应的超时时间 timeout。ImmediatePriority 为 -1 立即执行，UserBlockingPriority 为 250ms，NormalPriority 为 5000ms，LowPriority 为 10000ms，IdlePriority 为最大整数永不超时。这种设计让调度器能在响应速度与任务公平性之间取得平衡，避免任务饿死。

### expirationTime

expirationTime 表示任务的过期时间，计算方式为 expirationTime = startTime + timeout。它决定了任务最晚必须开始执行的时间点，防止任务因为不断被高优先级任务打断而无限期推迟。例如当前时间 currentTime = 1000ms，某个任务的 startTime = 1000ms，优先级是 UserBlockingPriority（超时时间 250ms），那么 expirationTime = 1250，这意味着该任务必须在 1250ms 前开始执行否则就会被视为过期并提升优先级进入过期队列优先处理。

### newTask

newTask 是 Scheduler 内部管理的核心数据结构，包含 id（自增编号）、callback（任务执行函数）、priorityLevel（调度优先级）、startTime（计划开始时间）、expirationTime（过期时间）、sortIndex（排序索引）等关键属性。调度器会根据其中的优先级、开始时间和过期时间，将它合理地分配到 timerQueue 或 taskQueue，从而驱动整个调度流程。

![20240804132229](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240804132229.png)

## taskQueue 和 timerQueue

```ts
if (startTime > currentTime) {
  newTask.sortIndex = startTime;
  push(timerQueue, newTask);

  if (peek(taskQueue) === null && newTask === peek(timerQueue)) {
    if (isHostTimeoutScheduled) {
      cancelHostTimeout();
    } else {
      isHostTimeoutScheduled = true;
    }
    requestHostTimeout(handleTimeout, startTime - currentTime);
  }
} else {
  newTask.sortIndex = expirationTime;
  push(taskQueue, newTask);
  if (!isHostCallbackScheduled && !isPerformingWork) {
    isHostCallbackScheduled = true;
    requestHostCallback(flushWork);
  }
}

return newTask;
```

这段代码是 React Scheduler 任务分配与调度的核心逻辑，任务分配流程如下图所示：

![20260116095743](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116095743.png)

对于延迟任务（startTime > currentTime），将任务放入 timerQueue 并以 startTime 作为排序索引。如果这是当前最早的延迟任务，则会设置或更新定时器 requestHostTimeout，确保在到达延迟时间时能被激活转移到 taskQueue 执行。

对于立即任务（startTime ≤ currentTime），将任务放入 taskQueue 并以 expirationTime 作为排序索引。如果调度器当前没有正在执行的任务会调用 requestHostCallback(flushWork) 立即触发调度。

一个直观的例子是富文本编辑器：用户敲击键盘时更新任务会立即进入 taskQueue 并立刻执行以保证输入无延迟。系统每隔 5 秒自动保存一次，这类任务会先进入 timerQueue 等到延迟时间到达后再转移到 taskQueue 执行。通过这种分配策略，Scheduler 能在保证用户交互流畅的同时把非关键任务延后执行，从而提升整体性能和体验。

## 总结

在 React 中，scheduleCallback 是调度任务的入口。整个任务入队与调度的流程如下图所示：

![20260116100048](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116100048.png)

scheduleCallback 会根据优先级计算出任务的开始时间 startTime 和过期时间 expirationTime，再生成对应的 Task 对象。如果任务需要延迟执行就放入 timerQueue 并通过定时器在到点时转移到 taskQueue。如果任务可以立即执行则直接放入 taskQueue 并触发调度。这种设计既能保证高优先级任务立即响应，也能让低优先级任务在适当时机执行，从而平衡性能与交互体验。


## 学习导航

- 上一篇：[8. schedule调度——任务生成](08-schedule调度-任务生成.md)
- 下一篇：[10. Schedule调度——任务执行启动机制](10-Schedule调度-任务执行启动机制.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
