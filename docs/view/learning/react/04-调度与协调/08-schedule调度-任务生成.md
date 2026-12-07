---
title: "schedule调度——任务生成"
description: "React 源码系列第 8 篇：schedule调度——任务生成。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/8. schedule调度——任务生成.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# schedule调度——任务生成

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

> **来源说明**：本页整理自用户提供的本地资料「8. schedule调度——任务生成.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在前面的文章中我们讲到 updateContainer 函数调用 scheduleUpdateOnFiber 开始调度更新任务。本文将详细讲解 React 的 Schedule 调度流程，重点分析任务是如何生成、如何根据优先级进行调度的。

React 的更新流程分为两个阶段：render 阶段构建 Fiber Tree，commit 阶段将变更应用到真实 DOM。本文聚焦于 render 阶段中任务的生成和调度部分，也就是从 scheduleUpdateOnFiber 到任务真正开始执行之间发生的事情。

当更新任务产生时（如调用 setState、useState），会进入 scheduleUpdateOnFiber 函数。Scheduler 调度器根据任务优先级决定执行时机：同步任务（SyncLane）进入微任务队列立即执行，异步任务根据优先级（Immediate、UserBlocking、Normal、Idle）通过宏任务机制延后执行。简单来说，Scheduler 负责"何时做"，决定任务何时执行以及执行多长时间。

React 调度流程的整体架构如下图所示：

![20260116093611](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116093611.png)

这个流程图清晰展示了 React 从触发更新到最终渲染的完整过程。整个流程可以分为三个主要阶段：

调度阶段（Scheduler）：从 scheduleUpdateOnFiber 开始，通过 markRootUpdated 标记更新，然后 ensureRootIsScheduled 根据优先级判断走同步还是异步路径。同步任务通过微任务队列立即执行，异步任务则通过 MessageChannel 创建宏任务在合适时机执行。

渲染阶段（Reconciler）：无论同步还是异步任务，最终都会进入 Reconciler 协调器执行 render 阶段的工作。在这个阶段 React 通过 performUnitOfWork 遍历 Fiber 树，执行 beginWork 生成子节点和 completeWork 完成节点处理，最终构建出完整的 Fiber Tree。

提交阶段（Commit）：当 Fiber Tree 构建完成后进入 commit 阶段，依次执行 before mutation（快照前）、mutation（操作 DOM）、layout（布局后）三个子阶段，完成真实 DOM 的更新和副作用的执行，最终由浏览器绘制呈现给用户。

## scheduleUpdateOnFiber()

接着前面的内容，我们这个时候进入到了 scheduleUpdateOnFiber 函数里面来了：

![20240721224528](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721224528.png)

scheduleUpdateOnFiber 函数是 React 调度更新的核心入口，下面是该函数的核心源码实现（已删除非必要代码）：

```ts
export function scheduleUpdateOnFiber(
  root: FiberRoot,
  fiber: Fiber,
  lane: Lane,
  eventTime: number
) {
  checkForNestedUpdates();

  markRootUpdated(root, lane, eventTime);

  if (
    (executionContext & RenderContext) !== NoLanes &&
    root === workInProgressRoot
  ) {
    workInProgressRootRenderPhaseUpdatedLanes = mergeLanes(
      workInProgressRootRenderPhaseUpdatedLanes,
      lane
    );
  } else {
    if (root === workInProgressRoot) {
      if (
        deferRenderPhaseUpdateToNextBatch ||
        (executionContext & RenderContext) === NoContext
      ) {
        workInProgressRootInterleavedUpdatedLanes = mergeLanes(
          workInProgressRootInterleavedUpdatedLanes,
          lane
        );
      }
      if (workInProgressRootExitStatus === RootSuspendedWithDelay) {
        markRootSuspended(root, workInProgressRootRenderLanes);
      }
    }

    ensureRootIsScheduled(root, eventTime);
  }
}
```

scheduleUpdateOnFiber 方法的核心作用是在指定 Fiber 节点上触发一次调度更新任务。它在 React 内部被频繁调用，例如组件状态发生变化时（setState 或 useState）都会通过它来发起一次完整的更新流程。

函数执行流程大致如下：首先调用 checkForNestedUpdates 检查是否存在循环更新的情况，例如在类组件的 render 方法中调用 setState 可能引发的死循环，这种场景会导致函数反复调用自身形成死循环。如果检测到这种情况 React 会在开发环境下抛出警告，并在一定层级后强制报错避免浏览器直接卡死。随后调用 markRootUpdated(root, lane, eventTime) 将对应的 Root 标记为待更新状态，意味着该根节点需要进入下一步的更新流程。

scheduleUpdateOnFiber 函数的执行流程如下图所示：

![20260116093652](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116093652.png)

### markRootUpdated

markRootUpdated 方法用于在 FiberRoot 上标记一次新的更新，其核心源码实现如下：

```ts
export function markRootUpdated(
  root: FiberRoot,
  updateLane: Lane,
  eventTime: number
) {
  root.pendingLanes |= updateLane;
  if (updateLane !== IdleLane) {
    root.suspendedLanes = NoLanes;
    root.pingedLanes = NoLanes;
  }

  const eventTimes = root.eventTimes;
  const index = laneToIndex(updateLane);
  eventTimes[index] = eventTime;
}
```

这段代码的核心作用是在 FiberRoot 上标记一次新的更新，记录更新的优先级和发生时间并在必要时重置挂起状态。

首先通过 root.pendingLanes |= updateLane 将新的更新优先级合并到 pendingLanes，表示根节点有了新的待处理任务。如果本次更新的优先级不是空闲（IdleLane）说明这次更新需要立即进入调度流程，此时 React 会清空 root.suspendedLanes 和 root.pingedLanes。其中 suspendedLanes 表示哪些优先级的更新因为等待数据（比如 Suspense 组件的异步请求）而被挂起，pingedLanes 表示之前被挂起的更新中哪些已经被唤醒（比如数据加载完成后触发）。将它们清空意味着：一旦有新的高优先级更新进来，之前的挂起/唤醒状态都会被丢弃，React 会以新任务为主重新调度。最后根据 updateLane 的索引在 eventTimes 中记录对应的 eventTime，用于后续调度和过期时间计算。

markRootUpdated 的执行流程如下图所示：

![20260116094002](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116094002.png)

综上 markRootUpdated 的作用不仅是记录更新的优先级和时间，还会在必要时清空挂起与唤醒的状态，以确保新的高优先级任务能够被优先调度。这样可以避免过时的挂起逻辑干扰，保证 React 始终以最新、最紧急的更新为主导从而提升应用的响应速度和交互体验。

目前 FiberRoot 的状态如下图所示：

![20240730215344](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240730215344.png)

总结来说 markRootUpdated 的核心逻辑其实就在第一行：将本次更新的优先级 updateLane 附加到根节点的 pendingLanes 上，标记该应用有新的待处理任务。后续调度程序会根据这些待处理的优先级转换为具体的调度优先级从而决定任务的执行顺序。

### ensureRootIsScheduled

ensureRootIsScheduled 是更新流程中的必经步骤，它负责根据不同的更新优先级来安排任务并生成对应的调度优先级。

```ts
function ensureRootIsScheduled(root: FiberRoot, currentTime: number) {
  const existingCallbackNode = root.callbackNode;
  markStarvedLanesAsExpired(root, currentTime);

  const nextLanes = getNextLanes(
    root,
    root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes
  );

  if (nextLanes === NoLanes) {
    if (existingCallbackNode !== null) {
      cancelCallback(existingCallbackNode);
    }
    root.callbackNode = null;
    root.callbackPriority = NoLane;
    return;
  }

  const newCallbackPriority = getHighestPriorityLane(nextLanes);
  const existingCallbackPriority = root.callbackPriority;

  if (existingCallbackPriority === newCallbackPriority) {
    return;
  }

  if (existingCallbackNode != null) {
    cancelCallback(existingCallbackNode);
  }

  let newCallbackNode;

  if (newCallbackPriority === SyncLane) {
    scheduleSyncCallback(performSyncWorkOnRoot.bind(null, root));

    scheduleMicrotask(() => {
      if ((executionContext & (RenderContext | CommitContext)) === NoContext) {
        flushSyncCallbacks();
      }
    });

    newCallbackNode = null;
  } else {
    let schedulerPriorityLevel;

    switch (lanesToEventPriority(nextLanes)) {
      case DiscreteEventPriority:
        schedulerPriorityLevel = ImmediateSchedulerPriority;
        break;
      case ContinuousEventPriority:
        schedulerPriorityLevel = UserBlockingSchedulerPriority;
        break;
      case DefaultEventPriority:
        schedulerPriorityLevel = NormalSchedulerPriority;
        break;
      case IdleEventPriority:
        schedulerPriorityLevel = IdleSchedulerPriority;
        break;
      default:
        schedulerPriorityLevel = NormalSchedulerPriority;
        break;
    }

    newCallbackNode = scheduleCallback(
      schedulerPriorityLevel,
      performConcurrentWorkOnRoot.bind(null, root)
    );
  }

  root.callbackPriority = newCallbackPriority;
  root.callbackNode = newCallbackNode;
}
```

ensureRootIsScheduled 的主要逻辑是：根据当前根节点的更新情况决定是否需要调度新任务并为其分配合适的调度优先级。

首先通过 root.callbackNode 获取当前已调度的任务方便后续进行取消或复用，随后调用 markStarvedLanesAsExpired(root, currentTime) 检查是否存在长期未被处理的 lane 并将其标记为过期，确保不会一直被饿死。接着使用 getHighestPriorityLane(nextLanes) 获取最高优先级的任务，如果当前已有的任务与新任务优先级相同就可以直接复用避免重复调度从而减少性能开销。

然后根据优先级类型调度新任务：对于同步优先级（SyncLane）通过 scheduleLegacySyncCallback 或 scheduleSyncCallback 立即调度，并利用微任务（flushSyncCallbacks）尽快执行；对于异步优先级先将 lanes 转换为事件优先级，再映射到具体的 Scheduler 优先级（如 Immediate、UserBlocking、Normal、Idle）最后调用 scheduleCallback 启动新的并发任务。最后将新的 callbackPriority 和 callbackNode 保存到 root 上，确保调度系统能正确追踪和管理该任务。

整个 ensureRootIsScheduled 的过程可以总结为：取出最高优先级任务 → 比较是否可复用 → 必要时取消旧任务并调度新任务 → 更新 root 状态。其中通过 lane → 事件优先级 → 调度优先级的映射，React 能够根据任务类型（如用户交互、网络请求、动画等）合理分配资源，让调度既高效又具备弹性。

ensureRootIsScheduled 的执行流程如下图所示：

![20260116094031](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116094031.png)

## 同步任务和异步任务

借助 ensureRootIsScheduled 我们可以清晰地区分同步任务和异步任务。

在 React 中同步任务优先级（SyncLane）专门用于那些必须立即执行、不能延迟的任务。这类任务往往直接关系到用户体验，需要在操作发生后立刻给出界面反馈。典型场景包括用户交互类任务（如用户点击按钮、链接需要马上触发界面更新，提交表单后需要立即处理数据并更新视图，用户输入文字时界面应实时更新例如输入法的字符展示）、高优先级状态更新（如调用 ReactDOM.flushSync 要求立即刷新 UI，在事件处理函数中一次性更新多个 state 需要立刻生效以保证界面一致性）、关键生命周期中的更新（componentDidMount、componentDidUpdate、componentWillUnmount 等生命周期方法里触发的更新，这些方法必须在指定的时机立刻执行才能确保组件逻辑的正确性）。

例如当我们在组件中添加一个点击事件时：

```tsx
import React, { useState } from "react";

const App = () => {
  const [clicked, setClicked] = useState(false);

  function handleClick() {
    setClicked(true);
  }
  return (
    <button onClick={handleClick}>{clicked ? "Clicked!" : "Click me"}</button>
  );
};

export default App;
```

当用户点击按钮时，这次更新会直接进入同步优先级的判断分支立即触发渲染。

![20240730223343](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240730223343.png)

类似地在组件生命周期方法中触发的更新同样属于同步任务：

```jsx
import React, { Component } from "react";

class LifecycleComponent extends Component {
  constructor(props) {
    super(props);
    this.state = { count: 0 };
  }

  componentDidMount() {
    this.setState({ count: this.state.count + 1 });
  }

  componentDidUpdate(prevProps, prevState) {
    if (prevState.count !== this.state.count) {
      console.log("Count updated:", this.state.count);
    }
  }

  render() {
    return <div>Count: {this.state.count}</div>;
  }
}

export default LifecycleComponent;
```

同步任务优先级意味着更新会在当前帧内立即执行不会延迟到下一帧。这保证了用户操作或关键生命周期中的状态变化能第一时间反映到界面上。

异步任务（Asynchronous Tasks）指的是那些不需要立刻执行可以延后到合适时机再运行的任务。它们具有以下几个特点：非阻塞（异步任务不会卡住主线程可以在后台处理从而保证页面交互的流畅性）、可延迟（根据任务的优先级和调度策略它们可以被推迟到未来某个时间点再执行）、支持并发（在并发模式 Concurrent Mode 下 React 会并行调度和协调这些任务从而提升整体性能和用户体验）。

在 React 中异步任务的执行由调度器（Scheduler）负责管理。调度器会结合任务优先级和系统当前状态动态决定任务的执行时机。常见的使用场景之一是 useEffect Hook，它经常用于处理副作用操作例如数据请求、订阅和事件绑定，这类任务就非常适合以异步方式执行。

```jsx
import React, { useEffect, useState } from "react";

function FetchData() {
  const [data, setData] = useState(null);

  useEffect(() => {
    async function fetchData() {
      const response = await fetch("https://api.example.com/data");
      const result = await response.json();
      setData(result);
    }

    fetchData();
  }, []);
  if (!data) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <h1>Data:</h1>
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}

export default FetchData;
```

在这个示例中 useEffect 内部的数据请求会被作为异步任务执行，React 在源码中的调度流程如下图所示：

![20240730224845](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240730224845.png)

在 React 中异步任务的调度机制主要依赖于调度器（Scheduler）。调度器会根据任务的优先级以及系统的空闲情况灵活决定任务的执行时机。常见的优先级类型包括：ImmediateSchedulerPriority（最高优先级任务会立即执行）、UserBlockingSchedulerPriority（用户阻塞优先级略低于立即执行常用于需要尽快响应用户操作的任务）、NormalSchedulerPriority（普通优先级用于大部分常规任务）、IdleSchedulerPriority（空闲优先级仅在浏览器处于空闲状态时才执行不会影响主线程）。

借助这种分级的异步调度机制 React 能够在保证界面流畅性的同时合理分配执行时机，让关键任务优先完成而次要任务在后台或空闲时处理，从而显著优化性能和用户体验。

## 同步任务处理函数 scheduleSyncCallback

如果当前任务是同步任务 React 会调用：

```js
scheduleSyncCallback(performSyncWorkOnRoot.bind(null, root));
```

scheduleSyncCallback 的实现如下：

```js
export function scheduleSyncCallback(callback: SchedulerCallback) {
  if (syncQueue === null) {
    syncQueue = [callback];
  } else {
    syncQueue.push(callback);
  }
}
```

它的作用就是：把同步回调函数加入内部队列 syncQueue，等待在下一次事件循环（tick）或调用 flushSyncCallbackQueue 时统一执行。如果 syncQueue 为空（null）说明这是第一次添加回调，则初始化队列并把当前回调放进去；如果队列已存在直接把新的回调推入队列。这里传入的 callback 就是 performSyncWorkOnRoot，它负责真正执行同步更新任务。换句话说 scheduleSyncCallback 只是负责排队，而执行逻辑则交由 performSyncWorkOnRoot 完成。

### performSyncWorkOnRoot

performSyncWorkOnRoot 方法的核心源码实现如下：

```ts
function performSyncWorkOnRoot(root) {
  if ((executionContext & (RenderContext | CommitContext)) !== NoContext) {
    throw new Error('Should not already be working.');
  }

  flushPassiveEffects();

  let lanes = getNextLanes(root, NoLanes);
  if (!includesSomeLane(lanes, SyncLane)) {
    ensureRootIsScheduled(root, now());
    return null;
  }

  let exitStatus = renderRootSync(root, lanes);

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

  if (exitStatus === RootDidNotComplete) {
    throw new Error('Root did not complete. This is a bug in React.');
  }

  const finishedWork: Fiber = (root.current.alternate: any);
  root.finishedWork = finishedWork;
  root.finishedLanes = lanes;
  commitRoot(
    root,
    workInProgressRootRecoverableErrors,
    workInProgressTransitions,
  );

  ensureRootIsScheduled(root, now());

  return null;
}
```

performSyncWorkOnRoot 的核心作用是在同步模式下执行 React 根节点的渲染任务。它会处理渲染过程中的多种情况：刷新副作用、错误恢复、提交渲染结果并在最后确保根节点继续维持正确的调度。

其主要执行流程可以概括为三步：首先调用 renderRootSync 方法根据更新任务生成新的 Fiber 树，然后将生成的 FiberTree 标记为完成并挂载到应用的根节点 root 上，最后调用 commitRoot 进入 commit 阶段把 FiberTree 的变更应用到真实 DOM 最终更新到页面上。performSyncWorkOnRoot 就是同步更新的核心入口，负责从 FiberTree 的构建到最终 DOM 提交的完整闭环。

performSyncWorkOnRoot 的执行流程如下图所示：

![20260116094100](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116094100.png)

### flushSyncCallbacks

在前面的内容中我们讲到所有同步任务都集中存放在 syncQueue 中，由 flushSyncCallbackQueue 统一触发执行。这样方便在合适的时机（如事件循环的末尾）一次性清空队列保持调度逻辑简单、可控。

在同步任务的处理逻辑中 React 会通过以下代码把任务放入微任务队列：

```js
scheduleMicrotask(() => {
  if ((executionContext & (RenderContext | CommitContext)) === NoContext) {
    flushSyncCallbacks();
  }
});
```

这段逻辑的设计目的有两个：首先是合并多次更新，在一次事件回调中可能会多次调用 setState，如果每次都立即触发渲染会导致性能浪费。放入微任务队列后 React 可以把这些更新批量合并一次性执行。例如下面的代码：

```js
setCount((c) => c + 1);
setCount((c) => c + 1);
```

如果每次调用都立即触发渲染就会造成性能浪费。通过放入 syncQueue 并延迟到微任务阶段统一执行，React 就能批量合并这些更新只渲染一次。其次是保证执行优先级：微任务的优先级高于宏任务，因此这些更新会在浏览器下次渲染前立即完成不会被 setTimeout 等宏任务打断，确保 UI 始终保持最新状态。

它的执行过程如下：当同步更新触发时回调会被推入 syncQueue，React 再通过 scheduleMicrotask 注册一次 flushSyncCallbacks 到微任务队列，当当前同步代码执行完毕后微任务会触发，flushSyncCallbacks 依次取出并执行 syncQueue 中的回调最终完成真正的同步更新。

flushSyncCallbacks 的核心源码实现如下：

```ts
export function flushSyncCallbacks() {
  if (!isFlushingSyncQueue && syncQueue !== null) {
    isFlushingSyncQueue = true;
    let i = 0;
    const previousUpdatePriority = getCurrentUpdatePriority();
    try {
      const isSync = true;
      const queue = syncQueue;
      setCurrentUpdatePriority(DiscreteEventPriority);
      for (; i < queue.length; i++) {
        let callback = queue[i];
        do {
          callback = callback(isSync);
        } while (callback !== null);
      }
      syncQueue = null;
      includesLegacySyncCallbacks = false;
    } catch (error) {
      if (syncQueue !== null) {
        syncQueue = syncQueue.slice(i + 1);
      }
      scheduleCallback(ImmediatePriority, flushSyncCallbacks);
      throw error;
    } finally {
      setCurrentUpdatePriority(previousUpdatePriority);
      isFlushingSyncQueue = false;
    }
  }
  return null;
}
```

这段函数的核心逻辑就是循环执行 syncQueue 中的回调逐一完成同步更新。如果发生错误 React 会保留未执行的任务并立即重试，保证任务不会丢失。

flushSyncCallbacks 的执行流程如下图所示：

![20260116094136](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116094136.png)

flushSyncCallbacks 在 React 源码中的实际执行效果如下图所示：

![20240802035231](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240802035231.png)

React 的同步更新并不是立即执行，而是通过微任务机制在当前事件循环末尾统一完成。更新先入队避免在同一事件里多次 setState 造成重复渲染，微任务优先级高保证更新能在下次渲染前完成不会被宏任务打断。这种机制让 React 同时兼顾了性能优化（合并批量更新）和用户体验（保证界面响应及时）。

## 异步更新

如果新的回调优先级 newCallbackPriority 不等于 SyncLane，说明当前任务属于异步任务需要进入并发更新流程。

![20240802041046](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240802041046.png)

正如前面提到的 React 与 Scheduler 是两个相对独立的模块：React 内部有自己的事件优先级，Scheduler 内部则维护一套调度优先级。当 React 产生更新时需要将事件优先级映射为调度器能够识别的调度优先级，才能交由 Scheduler 进行任务调度。

具体代码如下：

```js
newCallbackNode = scheduleCallback(
  schedulerPriorityLevel,
  performConcurrentWorkOnRoot.bind(null, root)
);
```

这里 schedulerPriorityLevel 由 React 的事件优先级转换而来，performConcurrentWorkOnRoot 表示并发模式下执行根节点更新的任务，newCallbackNode 返回的就是调度器创建的 task 任务后续由 Scheduler 统一管理。到这一刻 React 的更新请求才真正进入 Scheduler 的调度阶段，也就是从"React 内部的更新逻辑"正式交接到"调度器的任务管理"。

异步更新的流程如下图所示：

![20260116094202](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116094202.png)

这里 newCallbackNode 就是本次的 task 任务：

![20240802041729](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240802041729.png)

随后这个任务会被存储到应用根节点 root 的 callbackNode 属性中，用来记录当前待执行的调度任务。至此同步阶段的准备工作基本完成，而回调函数则会在新生成的宏任务中异步执行进入真正的调度与更新流程。

## 总结

在 React 中更新请求会先通过 scheduleUpdateOnFiber 标记并进入调度流程。随后 ensureRootIsScheduled 根据任务优先级判断是走同步更新还是异步并发更新：同步任务通过 scheduleSyncCallback 推入 syncQueue 在微任务阶段统一执行，异步任务则会调用 scheduleCallback 交给 Scheduler 生成新的 task。最终这个 task 被挂到 root.callbackNode，等待宏任务触发后进入真正的调度与更新阶段实现从 React 内部逻辑到调度器管理的完整闭环。

整个任务生成流程的总结如下图所示：

![20260116094247](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116094247.png)

整个 React 任务生成流程在源码中的完整执行链路如下图所示：

![20250914151945](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250914151945.png)


## 学习导航

- 上一篇：[7. React 任务队列-最小堆](07-React-任务队列-最小堆.md)
- 下一篇：[9. schedule调度——任务入队与调度](09-schedule调度-任务入队与调度.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
