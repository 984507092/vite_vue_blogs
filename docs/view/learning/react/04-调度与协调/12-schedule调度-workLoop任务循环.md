---
title: "schedule调度——workLoop任务循环"
description: "React 源码系列第 12 篇：schedule调度——workLoop任务循环。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/12. schedule调度——workLoop任务循环.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

> **来源说明**：本页整理自用户提供的本地资料「12. schedule调度——workLoop任务循环.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

# Schedule 调度 — workLoop 任务循环

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

在前面我们看到 flushWork 负责建立执行环境，并最终把任务处理交给 workLoop。workLoop 是 Scheduler 的核心工作循环，不断从任务队列中取出最高优先级的任务执行，在时间片用尽时中断任务，在下一帧恢复执行。本文将详细分析 workLoop 如何实现任务的中断、恢复和执行。

## workLoop 任务的中断和恢复

在 React 的任务执行机制中，有两个至关重要的特性：中断和恢复。workLoop 通过时间片管理实现这两个特性，下面是核心源码：

```ts
function workLoop(hasTimeRemaining, initialTime) {
  let currentTime = initialTime;
  // 先把过期的任务从 timerQueue 捞出来丢到 taskQueue 打包一块执行了
  advanceTimers(currentTime);
  // 获取优先级最高的任务
  currentTask = peek(taskQueue);
  // 循环任务队列
  while (
    currentTask !== null &&
    !(enableSchedulerDebugging && isSchedulerPaused)
  ) {
    if (
      currentTask.expirationTime > currentTime &&
      // shouldYieldToHost 这个函数用来判断是否需要等待
      (!hasTimeRemaining || shouldYieldToHost())
    ) {
      // 如果没有剩余时间或者该任务停止了就退出循环
      break;
    }
    // 取出当前的任务中的回调函数 performConcurrentWorkOnRoot
    const callback = currentTask.callback;
    if (typeof callback === "function") {
      // 只有 callback 为函数时才会被识别为有效的任务
      currentTask.callback = null;
      // 设置执行任务的优先级，回想下 flushWork中的恢复优先级，关键就在这
      currentPriorityLevel = currentTask.priorityLevel;
      const didUserCallbackTimeout = currentTask.expirationTime <= currentTime;
      if (enableProfiling) {
        markTaskRun(currentTask, currentTime);
      }

      // 如果返回新的函数,表示当前的工作还没有完成
      const continuationCallback = callback(didUserCallbackTimeout);
      currentTime = getCurrentTime();
      if (typeof continuationCallback === "function") {
        // 这里是真正的恢复任务，等待下一轮循环时执行
        currentTask.callback = continuationCallback;

        if (enableProfiling) {
          markTaskYield(currentTask, currentTime);
        }
      } else {
        if (enableProfiling) {
          markTaskCompleted(currentTask, currentTime);
          currentTask.isQueued = false;
        }
        if (currentTask === peek(taskQueue)) {
          // 不需要恢复任务了，标识当前任务已执行完，把任务从队列中移除掉
          pop(taskQueue);
        }
      }
      // 先把过期的任务从 timerQueue 捞出来丢到 taskQueue 打包一块执行了
      advanceTimers(currentTime);
    } else {
      pop(taskQueue);
    }
    // 获取最高优先级的任务（不一定是下一个任务）
    currentTask = peek(taskQueue);
  }
  // Return whether there's additional work
  if (currentTask !== null) {
    // 还有任务说明调度被暂停了，返回true标明需要恢复任务
    return true;
  } else {
    const firstTimer = peek(timerQueue);
    if (firstTimer !== null) {
      // 任务都跑完了
      requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
    }
    // 返回false意味着当前任务都执行完了，不需要恢复
    return false;
  }
}
```

workLoop 的核心流程分为三步：

第一步是准备任务。调用 `advanceTimers` 把到期的延迟任务从 `timerQueue` 转移到 `taskQueue`，然后 `peek(taskQueue)` 获取最高优先级任务。

第二步是执行任务。检查时间片是否用尽，如果任务未过期且 `shouldYieldToHost()` 返回 true 就中断循环。否则执行 `callback` 得到 `continuationCallback`，返回函数说明未完成需要恢复，返回 null 说明已完成从队列弹出。

第三步是返回状态。返回 true 表示还有任务需要续帧，返回 false 表示队列清空。如果 `timerQueue` 有未来任务则用 `requestHostTimeout` 预约。

workLoop 的核心执行流程：

![20260116003234](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116003234.png)

### 任务中断

任务中断是 workLoop 实现时间切片的核心机制。在 while 循环中有一段关键代码：

```js
    if (
      currentTask.expirationTime > currentTime &&
      // shouldYieldToHost 这个函数用来判断是否需要等待
      (!hasTimeRemaining || shouldYieldToHost())
    ) {
      // 如果没有剩余时间或者该任务停止了就退出循环
      break;
    }
```

这段代码决定任务何时中断。`currentTask.expirationTime > currentTime` 说明任务未过期可以被打断，`shouldYieldToHost()` 判断是否需要让出主线程。

任务中断判断的流程图如下：

![20260116002251](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116002251.png)

shouldYieldToHost 负责精确判断是否需要让出主线程，源码如下：

```js
function shouldYieldToHost() {
  const timeElapsed = getCurrentTime() - startTime;
  if (timeElapsed < frameInterval) {
    return false;
  }

  if (enableIsInputPending) {
    if (needsPaint) {
      return true;
    }
    if (timeElapsed < continuousInputInterval) {
      if (isInputPending !== null) {
        return isInputPending();
      }
    } else if (timeElapsed < maxInterval) {
      if (isInputPending !== null) {
        return isInputPending(continuousOptions);
      }
    } else {
      return true;
    }
  }
  return true;
}
```

shouldYieldToHost 包含四层判断：

1. 帧预算控制：`timeElapsed < frameInterval`（约 5ms）时不让路，超出则考虑暂停。

2. 绘制优先：needsPaint 为真时立即让路避免掉帧。

3. 输入优先：支持 isInputPending API 时检测输入队列，有输入就立即让路。

4. 强制兜底：超出 maxInterval 必须停止避免长期占用主线程。

shouldYieldToHost 的判断流程图：

![20260116002558](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116002558.png)

`startTime` 在 `performWorkUntilDeadline` 里设置，表示本轮时间片的起点：

下图展示了 startTime 在 performWorkUntilDeadline 中的设置位置：

![20240808230427](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240808230427.png)

isInputPending 是浏览器提供的 API，用于检测是否有待处理的输入事件。源码定义如下：

```js
const isInputPending =
  typeof navigator !== "undefined" &&
  navigator.scheduling !== undefined &&
  navigator.scheduling.isInputPending !== undefined
    ? navigator.scheduling.isInputPending.bind(navigator.scheduling)
    : null;
```

若支持 isInputPending API，检测到输入时立即让路确保交互流畅。不支持时通过帧预算和兜底时长决定暂停时机。

综合"帧预算 + 输入检测 + 绘制需求 + 最长执行时间"判断是否暂停任务，未过期的任务优先被暂停避免抢占紧急任务。

下图展示了 shouldYieldToHost 的完整判断流程：

![20250915085440](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250915085440.png)

### 任务执行

任务执行是 workLoop 的核心环节。Scheduler 会先从 `currentTask` 中取出待执行的回调函数 `callback`，这个 `callback` 实际上就是在调用 `scheduleCallback` 时传入的 `performConcurrentWorkOnRoot`：

```ts
function ensureRootIsScheduled(root: FiberRoot, currentTime: number) {
  newCallbackNode = scheduleCallback(
    schedulerPriorityLevel,
    performConcurrentWorkOnRoot.bind(null, root)
  );

  root.callbackPriority = newCallbackPriority;
  root.callbackNode = newCallbackNode;
}
```

任务执行的核心逻辑包括回调函数的执行和结果处理：

```ts
// 取出当前任务的回调函数
const callback = currentTask.callback;

if (typeof callback === "function") {
  // 有效任务才会进入执行
  currentTask.callback = null;
  currentPriorityLevel = currentTask.priorityLevel;
  const didUserCallbackTimeout = currentTask.expirationTime <= currentTime;

  if (enableProfiling) {
    markTaskRun(currentTask, currentTime);
  }

  // 执行回调，可能返回 continuationCallback
  const continuationCallback = callback(didUserCallbackTimeout);
  currentTime = getCurrentTime();

  if (typeof continuationCallback === "function") {
    // 如果返回函数，说明任务未完成，挂起等待恢复
    currentTask.callback = continuationCallback;
    if (enableProfiling) {
      markTaskYield(currentTask, currentTime);
    }
  } else {
    // 否则说明任务执行结束，标记完成并出队
    if (enableProfiling) {
      markTaskCompleted(currentTask, currentTime);
      currentTask.isQueued = false;
    }
    if (currentTask === peek(taskQueue)) {
      pop(taskQueue);
    }
  }

  // 执行完任务后，把已到期的定时任务转移进来
  advanceTimers(currentTime);
} else {
  // 无效任务直接丢掉
  pop(taskQueue);
}
```

返回值决定任务命运：返回 null 表示完成出队，返回函数表示被中断需要恢复。最后执行 `advanceTimers` 把 timerQueue 中过期任务转移到 taskQueue。

下图展示了任务执行的完整流程，包括回调执行和结果处理：

![20250915092736](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250915092736.png)

### 执行状态

React 通过 `performConcurrentWorkOnRoot` 的返回值来判断执行状态。首先看 `ensureRootIsScheduled` 如何调度任务：

```js
function ensureRootIsScheduled(root: FiberRoot, currentTime: number) {
  newCallbackNode = scheduleCallback(
    schedulerPriorityLevel,
    performConcurrentWorkOnRoot.bind(null, root)
  );

  root.callbackPriority = newCallbackPriority;
  root.callbackNode = newCallbackNode;
}
```

调用 `scheduleCallback` 后返回一个任务对象 `newTask` 并挂载到 `root.callbackNode` 上。`callbackNode` 实际对应的就是 `performConcurrentWorkOnRoot` 方法。

performConcurrentWorkOnRoot 是任务执行的核心函数，负责协调渲染流程并判断执行状态：

```ts
function performConcurrentWorkOnRoot(root, didTimeout) {

  if (enableProfilerTimer && enableProfilerNestedUpdatePhase) {
    resetNestedUpdateFlag();
  }

  // 当前是React事件，重置记录事件的时间
  currentEventTime = NoTimestamp;
  currentEventTransitionLane = NoLanes;

  if ((executionContext & (RenderContext | CommitContext)) !== NoContext) {
    throw new Error('Should not already be working.');
  }

  // 处理effect
  const originalCallbackNode = root.callbackNode;
  const didFlushPassiveEffects = flushPassiveEffects();
  if (didFlushPassiveEffects) {
    if (root.callbackNode !== originalCallbackNode) {

      return null;
    }
  }

  // 获取车道
  let lanes = getNextLanes(
    root,
    root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes,
  );
  // 如果 nextLanes 为 NoLanes，就证明所有任务都执行完毕了
  if (lanes === NoLanes) {
    // Defensive coding. This is never expected to happen.
    return null;
  }

  // 是否开启时间切片,如果返回的 false 则同步渲染
  const shouldTimeSlice =
    !includesBlockingLane(root, lanes) &&
    !includesExpiredLane(root, lanes) &&
    (disableSchedulerTimeoutInWorkLoop || !didTimeout);

  // 如果 CPU 时间 bound 触发,或者我们在同步更新模式中，则禁止时间切片，并使用同步渲染
  let exitStatus = shouldTimeSlice
    ? renderRootConcurrent(root, lanes)
    : renderRootSync(root, lanes);

  // 协调结束
  if (exitStatus !== RootInProgress) {
    // 出现异常
    if (exitStatus === RootErrored) {
      const errorRetryLanes = getLanesToRetrySynchronouslyOnError(root);
      if (errorRetryLanes !== NoLanes) {
        lanes = errorRetryLanes;
        exitStatus = recoverFromConcurrentError(root, errorRetryLanes);
      }
    }
    // 出现异常
    if (exitStatus === RootFatalErrored) {
      const fatalError = workInProgressRootFatalError;
      // 保存任务状态,例如 fiber 树的构建
      prepareFreshStack(root, NoLanes);
      markRootSuspended(root, lanes);
      ensureRootIsScheduled(root, now());
      throw fatalError;
    }

    // suspense 挂起
    if (exitStatus === RootDidNotComplete) {
      markRootSuspended(root, lanes);
    } else {
      // 渲染完成
      const renderWasConcurrent = !includesBlockingLane(root, lanes);
      const finishedWork: Fiber = (root.current.alternate: any);
      if (
        renderWasConcurrent &&
        !isRenderConsistentWithExternalStores(finishedWork)
      ) {
        exitStatus = renderRootSync(root, lanes);
        // We need to check again if something threw
        if (exitStatus === RootErrored) {
          const errorRetryLanes = getLanesToRetrySynchronouslyOnError(root);
          if (errorRetryLanes !== NoLanes) {
            lanes = errorRetryLanes;
            exitStatus = recoverFromConcurrentError(root, errorRetryLanes);
          }
        }
        if (exitStatus === RootFatalErrored) {
          const fatalError = workInProgressRootFatalError;
          prepareFreshStack(root, NoLanes);
          markRootSuspended(root, lanes);
          ensureRootIsScheduled(root, now());
          throw fatalError;
        }
      }

      root.finishedWork = finishedWork;
      root.finishedLanes = lanes;
      finishConcurrentRender(root, exitStatus, lanes);
    }
  }

  // 检查是否还有任务需要执行
  ensureRootIsScheduled(root, now());
  // 判断开始缓存起来的值是否一样
  if (root.callbackNode === originalCallbackNode) {
    // 渲染被阻断,返回一个新的performConcurrentWorkOnRoot函数,等待下一次调用
    return performConcurrentWorkOnRoot.bind(null, root);
  }
  return null;
}
```

performConcurrentWorkOnRoot 执行流程分为四步：

第一步处理副作用。调用 `flushPassiveEffects()` 处理 useEffect 回调，任务被取消则返回 null。

第二步确定渲染模式。调用 `getNextLanes()` 获取更新，返回 NoLanes 说明完成。根据优先级决定并发渲染（可中断）还是同步渲染（不可中断）。

第三步处理渲染结果。出错则恢复或抛异常，Suspense 挂起则标记 root，完成则将 finishedWork 赋值并进入 commit 阶段。

第四步判断是否恢复。`root.callbackNode === originalCallbackNode` 说明需要继续调度返回函数，否则返回 null。

performConcurrentWorkOnRoot 的执行流程图：

![20260116003312](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116003312.png)

React 更新流程分为两个阶段：render 阶段可中断支持时间切片，commit 阶段不可中断一次性完成 DOM 更新与副作用执行。

进入 commit 阶段时 React 将 `root.callbackNode` 置为 null 表明调度任务完成。下图展示 callbackNode 被清空的位置：

![20240810113713](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240810113713.png)

在 `performConcurrentWorkOnRoot` 函数的末尾，还包含一个关键判断：

```js
if (root.callbackNode === originalCallbackNode) {
  // 渲染被中断，返回一个新的 performConcurrentWorkOnRoot 函数，等待下次调度
  return performConcurrentWorkOnRoot.bind(null, root);
}
return null;
```

callbackNode 相同表示任务未被打断仍需恢复，返回新函数重新排入队列。不同表示被新更新替换，返回 null 结束调度。这就是并发调度的核心：中断点挂起，后续恢复执行避免阻塞。

决定渲染模式的关键分支如下：

```js
let exitStatus = shouldTimeSlice
  ? renderRootConcurrent(root, lanes)
  : renderRootSync(root, lanes);
```

`renderRootConcurrent` 支持时间切片可中断，`renderRootSync` 同步执行不中断。两者核心逻辑相同，区别在于是否调用 `shouldYield()` 让出执行权。

下图展示了两种渲染模式的代码对比：

![20240810115545](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240810115545.png)

两种模式的核心循环函数如下：

```js
// 并发模式：如果有下一个 fiber 并且时间片未过期，就继续执行
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}

// 同步模式：无条件执行到底
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}
```

`performUnitOfWork` 内部调用 `beginWork` 来构建 Fiber 节点逐步形成 Fiber Tree：

```js
function performUnitOfWork(unitOfWork: Fiber): void {
  const current = unitOfWork.alternate;

  let next = beginWork(current, unitOfWork, subtreeRenderLanes);
  unitOfWork.memoizedProps = unitOfWork.pendingProps;

  if (next === null) {
    // 没有子节点，当前 fiber 完成，进入 complete 阶段
    completeUnitOfWork(unitOfWork);
  } else {
    // 还有子节点，继续递归构建
    workInProgress = next;
  }
}
```

当 Fiber Tree 构建完成后，结果会挂载到 `root.finishedWork` 上并通过 `finishConcurrentRender` 进入 commit 阶段：

```js
root.finishedWork = finishedWork;
root.finishedLanes = lanes;
finishConcurrentRender(root, exitStatus, lanes);
```

finishConcurrentRender 最终会调用 `commitRoot` 触发不可中断的 commit 阶段：

```js
function finishConcurrentRender(root, exitStatus, lanes) {
  switch (exitStatus) {
    case RootErrored:
    case RootCompleted: {
      commitRoot(
        root,
        workInProgressRootRecoverableErrors,
        workInProgressTransitions
      );
      break;
    }
  }
}
```

完整的调度流程包含三个阶段：调度阶段将任务加入队列，render 阶段构建 Fiber Tree 可中断，commit 阶段提交到 DOM 不可中断。

下图展示了完整的调度流程，从任务调度到 Fiber 构建再到 DOM 提交：

![20240810133047](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240810133047.png)

如下流程图表示完整的调度流程：

![20260116002834](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116002834.png)

至此 Scheduler 的核心机制已讲解完毕。Scheduler 负责分配任务决定时机，Fiber 架构负责构建 Fiber Tree 与 UI 渲染。

## 总结

Scheduler 是 React 的调度核心，负责三个职责：

1. 管理任务优先级：用户输入最高优先级，数据请求更新可延后。

2. 决定执行时机：合理安排执行时间避免占用主线程导致掉帧。

3. 中断与恢复任务：大任务在合适时机中断，空闲时恢复执行保证流畅。

Scheduler 解决"何时执行"的问题，Fiber 架构负责"如何执行"。Fiber 把渲染拆分为细粒度工作单元，使渲染过程可中断、可恢复、可重用。

Scheduler 统筹全局分配时间片，Fiber 逐步完成更新并响应调度器的中断与恢复。两者协作实现可中断渲染、任务切片和流畅交互。

下图总结了 Scheduler 和 Fiber 的协作关系：

![20250916094612](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250916094612.png)


## 学习导航

- 上一篇：[11. schedule调度——flushWork执行入口](11-schedule调度-flushWork执行入口.md)
- 下一篇：[13. 虚拟DOM](13-虚拟DOM.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
