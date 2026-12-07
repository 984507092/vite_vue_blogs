---
title: "Schedule调度——任务执行启动机制"
description: "React 源码系列第 10 篇：Schedule调度——任务执行启动机制。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/10. Schedule调度——任务执行启动机制.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# Schedule调度——任务执行启动机制

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

> **来源说明**：本页整理自用户提供的本地资料「10. Schedule调度——任务执行启动机制.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在前面的章节中，我们已经分析了 React 如何生成任务（`scheduleUpdateOnFiber` → `ensureRootIsScheduled`），以及 Scheduler 如何将任务放入 taskQueue 或 timerQueue（`unstable_scheduleCallback`）。

但是，任务被创建并入队后，并不会立刻执行。真正决定这些任务何时开始执行、如何分片执行的，是 Scheduler 的执行循环机制。

这一机制的核心入口就是 `requestHostCallback`。它会将 React 的调度回调（通常是 `flushWork`）注册为全局变量，然后通过 `MessageChannel` 或其他机制，创建一个新的宏任务来驱动执行循环。

换句话说，前面讲的都是 “任务生成与排队”，从这一章开始，我们要进入 “任务执行与循环驱动” 的核心阶段。

接下来，我们就从 `requestHostCallback` 开始，逐步解析 Scheduler 是如何通过 宏任务 + 时间切片，实现任务的分批执行与主线程让渡的。

## requestHostCallback

`requestHostCallback` 是任务执行启动机制的核心入口函数，它将 React 的调度回调（通常是 `flushWork`）注册为全局变量，然后通过 MessageChannel 或其他机制创建一个新的宏任务来驱动执行循环。

下面是 `requestHostCallback` 的核心源码实现：

```js
let scheduledHostCallback = null;

function requestHostCallback(callback) {
  scheduledHostCallback = callback;
  if (!isMessageLoopRunning) {
    isMessageLoopRunning = true;
    schedulePerformWorkUntilDeadline();
  }
}
```

这个函数首先把传入的回调（这里是 `flushWork`）保存到全局的 `scheduledHostCallback` 作为本轮调度要执行的入口。然后用 `isMessageLoopRunning` 作为单次循环的门闸：如果消息循环尚未启动就把它置为 `true` 避免重复注册。最后调用 `schedulePerformWorkUntilDeadline()` 通过 MessageChannel 或 setImmediate 创建一个新的宏任务在下一次调度帧里异步触发执行。

`requestHostCallback` 的完整执行流程如下图所示：

![20260116005726](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116005726.png)

简而言之 `requestHostCallback` 负责注册一次调度循环并安排执行时机，确保 `flushWork` 只被安排一次且在浏览器让出主线程后以宏任务方式继续推进工作。

## MessageChannel

在 React 中 Scheduler 调度执行采用 MessageChannel 创建宏任务来驱动。理解这一点首先要区分宏任务和微任务的执行特点：每当一个宏任务执行结束浏览器会清空整个微任务队列，而微任务在执行过程中如果又产生新的微任务它们会继续被加入队列并立刻执行。

如果 React 把调度任务放在微任务队列中，那么在 Fiber 构建等复杂场景下大量切片任务会不停占用主线程导致浏览器迟迟得不到空闲，用户交互和页面渲染都会被"饿死"。因此 React 选择使用宏任务：将复杂任务拆分为多个小的切片，每个切片通过 MessageChannel 调度为一个宏任务，宏任务之间留出空档让浏览器可以先处理更高优先级的操作（如渲染、用户输入）。

这种时间切片（Time Slicing）的机制本质上是"化整为零"：避免单个任务长时间霸占主线程，让调度器能灵活插入高优先级任务，提升页面的流畅度与响应性。

### MessageChannel 和 setTimeout 的区别

在任务调度中 MessageChannel 相比 setTimeout 的优势主要体现在精度和性能两个方面。首先是精度更高延迟更低：`MessageChannel` 会在事件循环的下一个空闲时刻立即执行回调不受最小延迟的限制，而 `setTimeout` 存在最小延迟（通常为 4ms）并且在高负载情况下容易出现定时器抖动（Timer Jitter），实际触发时间可能比预期更早或更晚。

其次是与事件循环紧密集成：`MessageChannel` 是浏览器原生的事件机制能够避免定时器堆积问题使调度更稳定，而 `setTimeout` 在任务积压时容易出现堆积和延迟导致调度不够精确。

在 React 的调度器中这些差异至关重要。React 需要将复杂任务切分为多个小任务（时间切片），如果使用 `setTimeout` 切片之间的延迟可能过大或不稳定导致页面卡顿。而 `MessageChannel` 可以保证这些切片任务快速、连续地执行，同时在切片之间释放主线程让浏览器有机会处理渲染和用户交互。因此 React 选择 `MessageChannel` 作为任务调度的核心机制既保证了切片执行的高效性也提升了应用在高负载场景下的响应速度和流畅度。

### schedulePerformWorkUntilDeadline

`schedulePerformWorkUntilDeadline` 用于选择最合适的"宿主触发机制"，把 `performWorkUntilDeadline` 安排到下一次可执行时机运行。选择顺序是：`setImmediate` → `MessageChannel` → `setTimeout`（回退）。

下面是 `schedulePerformWorkUntilDeadline` 的核心源码实现：

```js
let schedulePerformWorkUntilDeadline;
if (typeof localSetImmediate === "function") {
  schedulePerformWorkUntilDeadline = () => {
    localSetImmediate(performWorkUntilDeadline);
  };
} else if (typeof MessageChannel !== "undefined") {
  const channel = new MessageChannel();
  const port = channel.port2;
  channel.port1.onmessage = performWorkUntilDeadline;

  schedulePerformWorkUntilDeadline = () => {
    port.postMessage(null);
  };
} else {
  schedulePerformWorkUntilDeadline = () => {
    localSetTimeout(performWorkUntilDeadline, 0);
  };
}
```

`schedulePerformWorkUntilDeadline` 的核心目的是把调度回调放到宿主事件循环中异步执行从而驱动下一帧的工作循环。它优先选择低延迟的方式（`setImmediate` 或 `MessageChannel`）在不支持时才回退到 `setTimeout`。这种策略既能避免微任务长时间占用主线程又能配合时间切片让浏览器有空隙处理渲染和用户交互。

在浏览器/Worker 环境中 `MessageChannel` 触发更稳定、延迟更低：它不受 `setTimeout` 最小 4ms 钳制影响也更不容易在高负载下产生抖动。实现方式是将 `performWorkUntilDeadline` 绑定到 `port1.onmessage`，随后用 `port.postMessage(null)` 触发执行。这种设计让调度过程既精准又稳定并结合时间切片在切片之间主动让出主线程，这样浏览器就能及时处理渲染和用户交互即使在高负载场景下也能保证页面保持流畅与可响应。

MessageChannel 的触发机制示意如下：

![20240804182604](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240804182604.png)

下面是一个简化的示例代码，展示了 MessageChannel 的工作原理：

```js
function createScheduler() {
  const channel = new MessageChannel();
  const port = channel.port2;

  channel.port1.onmessage = function () {
    performTask();
  };

  function scheduleTask() {
    port.postMessage(null);
  }

  function performTask() {
    console.log("任务执行");
  }

  return { scheduleTask };
}

const scheduler = createScheduler();
scheduler.scheduleTask();
```

MessageChannel 触发下一轮执行的流程如下图所示：

![20240804183121](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240804183121.png)

### performWorkUntilDeadline

`performWorkUntilDeadline` 是调度循环的执行入口。它会调用在 `requestHostCallback` 中注册的 `scheduledHostCallback`（通常是 `flushWork`），在一个时间片内尽量完成任务。如果回调返回还有工作就通过 `schedulePerformWorkUntilDeadline` 再排下一帧；否则结束循环并重置状态。换句话说它的作用就是按时间切片推进任务：有活就续帧，没活就收工。

下面是 `performWorkUntilDeadline` 的核心源码实现：

```ts
const performWorkUntilDeadline = () => {
  if (scheduledHostCallback !== null) {
    const currentTime = getCurrentTime();
    startTime = currentTime;
    const hasTimeRemaining = true;

    let hasMoreWork = true;
    try {
      hasMoreWork = scheduledHostCallback(hasTimeRemaining, currentTime);
    } finally {
      if (hasMoreWork) {
        schedulePerformWorkUntilDeadline();
      } else {
        isMessageLoopRunning = false;
        scheduledHostCallback = null;
      }
    }
  } else {
    isMessageLoopRunning = false;
  }
  needsPaint = false;
};
```

这个函数首先检查 `scheduledHostCallback` 是否存在，如果存在则获取当前时间并设置 `startTime` 和 `hasTimeRemaining`。然后在 try 块中调用 `scheduledHostCallback`（通常是 `flushWork`）并保存返回结果到 `hasMoreWork`。在 finally 块中根据 `hasMoreWork` 的值决定下一步：如果还有工作就调用 `schedulePerformWorkUntilDeadline()` 重新调度执行，否则将 `isMessageLoopRunning` 置为 `false` 并将 `scheduledHostCallback` 置为 `null` 结束循环。

`performWorkUntilDeadline` 的执行流程如下图所示：

![20260116005753](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116005753.png)

时间切片的执行流程示意如下：

![20240808213839](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240808213839.png)

## 总结

这一部分讲的是任务从入队到执行的调度循环。`requestHostCallback` 注册调度回调并用宏任务驱动，`schedulePerformWorkUntilDeadline` 负责选择触发机制（优先选择 `setImmediate` 或 `MessageChannel`，回退到 `setTimeout`），`performWorkUntilDeadline` 则在时间切片内推进任务有剩余就续帧，没有就收工。

整体思路就是任务分片执行，主线程定期让路，保证流畅与响应性。通过宏任务机制实现时间切片，让复杂任务拆分为多个小的切片执行，在切片之间主动让出主线程给浏览器处理渲染和用户交互，从而提升页面的流畅度与响应性。

整个任务执行启动机制的完整流程如下图所示：

![20260116005822](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116005822.png)


## 学习导航

- 上一篇：[9. schedule调度——任务入队与调度](09-schedule调度-任务入队与调度.md)
- 下一篇：[11. schedule调度——flushWork执行入口](11-schedule调度-flushWork执行入口.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
