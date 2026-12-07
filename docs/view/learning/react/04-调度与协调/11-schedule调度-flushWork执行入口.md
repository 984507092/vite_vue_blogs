---
title: "schedule调度——flushWork执行入口"
description: "React 源码系列第 11 篇：schedule调度——flushWork执行入口。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/11. schedule调度——flushWork执行入口.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# schedule调度——flushWork执行入口

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

> **来源说明**：本页整理自用户提供的本地资料「11. schedule调度——flushWork执行入口.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在上一章中我们看到调度循环是如何通过 `requestHostCallback → performWorkUntilDeadline` 被唤起的。进入真正的执行阶段时 Scheduler 会调用 `flushWork` ——它是任务执行的入口。

`flushWork` 的作用是取出队列中的任务，在时间切片内尽量完成，未完成的则交给下一帧继续。简而言之 `flushWork` 负责把任务从等待状态推进到实际执行，是调度器从"驱动"过渡到"消费任务"的关键一步。

## flushWork

`flushWork` 是任务执行的入口函数，它的作用是批量处理任务。下面是 `flushWork` 的核心源码实现：

```ts
function flushWork(hasTimeRemaining, initialTime) {
  isHostCallbackScheduled = false;
  if (isHostTimeoutScheduled) {
    isHostTimeoutScheduled = false;
    cancelHostTimeout();
  }

  isPerformingWork = true;
  const previousPriorityLevel = currentPriorityLevel;

  try {
    return workLoop(hasTimeRemaining, initialTime);
  } finally {
    currentTask = null;
    currentPriorityLevel = previousPriorityLevel;
    isPerformingWork = false;
  }
}
```

`flushWork` 本身并不直接执行任务，而是做了几件"前后场"的工作。首先复位调度状态：清理 `isHostCallbackScheduled`，如果 `isHostTimeoutScheduled` 为 `true` 则取消 `hostTimeout`。然后标记执行环境：将 `isPerformingWork` 置为 `true`，保存当前优先级到 `previousPriorityLevel`。接着委托实际执行：在 try 块中调用 `workLoop(hasTimeRemaining, initialTime)` 去批量消费任务。最后在 `finally` 块中收尾清理：恢复优先级、重置 `currentTask` 为 `null`、将 `isPerformingWork` 置为 `false`。

因此 `flushWork` 可以看作调度器的"外壳"：它负责建立和清理执行环境，而真正的任务执行逻辑则完全交给 `workLoop` 来完成，这也对应了 `performWorkUntilDeadline` 中的 `hasMoreWork` 判断。

`flushWork` 的完整执行流程如下图所示：

![20260116010058](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116010058.png)


## 学习导航

- 上一篇：[10. Schedule调度——任务执行启动机制](10-Schedule调度-任务执行启动机制.md)
- 下一篇：[12. schedule调度——workLoop任务循环](12-schedule调度-workLoop任务循环.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
