---
title: "Reconciler 与 Scheduler 的协作——时间切片与可中断渲染"
description: "React 源码系列第 16 篇：Reconciler 与 Scheduler 的协作——时间切片与可中断渲染。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/16. Reconciler 与 Scheduler 的协作——时间切片与可中断渲染.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# Reconciler 与 Scheduler 的协作——时间切片与可中断渲染

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

<MechanismDiagram id="react-update-render-commit" title="React 更新：队列、Fiber 渲染与提交" />

**读图：** 状态 setter 请求更新并排入队列，调度后逐步处理渲染工作。需要让出时，在工作单元边界交回宿主，之后按优先级继续或重新计算；完成的候选树才进入 commit。虚线表示可重入渲染，不是从任意 JavaScript 指令强行抢占。一次被放弃的 render 不应执行网络写入等外部副作用。

> **来源说明**：本页整理自用户提供的本地资料「16. Reconciler 与 Scheduler 的协作——时间切片与可中断渲染.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

::: warning 原理校正：先区分可中断的 render 与同步的 commit
下方保留的来源笔记中，“每个工作单元约 5ms”“立即中断”“保证流畅”“React 18 默认所有更新并发”等表述过强。时间片预算是特定调度实现的让出阈值，不是每个 Fiber 的固定执行时长，也不是稳定的公共 API。React 在工作单元之间协作式检查让出，不能任意抢占正在执行的 JavaScript 或长组件函数；长计算仍可阻塞主线程。

并发 render 可能暂停、继续，也可能丢弃后按新输入重新计算；不要假设每次都从原位置恢复。commit 对宿主树的修改按一致的同步提交完成，不与 render 的可让出过程混同。启用新根使并发能力可用，不表示所有更新都自动成为可中断的低优先级更新；实际行为取决于更新类型与使用的并发特性。

结合本页新增原理图阅读，按箭头区分“安排工作”“工作单元边界让出”和“提交可见结果”。公共行为参考 [React 18 并发说明](https://react.dev/blog/2022/03/29/react-v18) 与 [Render and Commit](https://react.dev/learn/render-and-commit)；下方代码仍按来源对应版本分析，原资料文件不作改写。
:::

在前面的文章中，我们深入剖析了 Fiber 树的构建过程：`beginWork` 向下遍历创建节点并执行 diff，`completeWork` 向上回溯创建 DOM 并收集副作用。我们知道 render 阶段是可以被打断的，但一直没有揭开这个机制背后的真相。

想象这样一个场景：你正在渲染一个包含 10000 条数据的列表，突然用户点击了页面上的按钮。如果 React 必须等列表渲染完才能响应这次点击，用户会明显感觉到卡顿。但实际上，React 能够立即中断列表渲染，优先处理用户的点击，然后再回来继续渲染列表。这种"魔法"是如何实现的？

答案就在 Reconciler（协调器）和 Scheduler（调度器）的精密配合中。React 通过时间切片（Time Slicing）将渲染任务拆分成多个小单元，每个单元执行约 5ms。在每个单元执行完后，React 会检查：时间片用完了吗？有更高优先级的任务吗？如果需要，就立即让出主线程，等下次继续。

本文将揭开这套机制的完整面纱：Scheduler 如何管理任务队列和优先级？如何判断何时应该让出主线程？为什么选择 MessageChannel 而不是 setTimeout？Reconciler 如何保存和恢复渲染进度？高优先级任务如何插队？低优先级任务如何避免饥饿？这些问题的答案，将让你真正理解 React 并发渲染的核心原理。

## 为什么需要时间切片和可中断渲染

在 React 15 及之前的版本中，React 使用的是递归的方式来更新组件树（Stack Reconciler）。一旦开始更新，就会一直递归到整棵树更新完成，这个过程是无法中断的。如果组件树很大，这个过程可能会持续很长时间，导致浏览器无法响应用户的输入，页面会出现卡顿。

```js
function updateComponent(component) {
  // 更新当前组件
  const newElement = component.render();

  // 递归更新子组件
  newElement.children.forEach((child) => {
    updateComponent(child); // 无法中断，必须一次性完成
  });

  // 更新 DOM
  updateDOM(component);
}
```

这种同步的递归更新方式有几个明显的问题：

1. 长时间占用主线程：更新过程中无法响应用户输入、动画等高优先级任务
2. 无法按优先级处理：所有更新都必须立即完成，无法区分紧急和不紧急的更新
3. 无法实现并发渲染：无法在更新过程中插入其他任务

React 16 引入的 Fiber 架构（Fiber Reconciler）就是为了解决这些问题。通过时间切片（Time Slicing）和可中断渲染（Interruptible Rendering），React 可以将渲染工作拆分成多个小任务，在执行过程中随时响应高优先级任务：

![20260101220116](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260101220116.png)

这个流程展示了 Fiber 架构的核心机制：

- 任务拆分：每个工作单元（performUnitOfWork）执行时间约 5ms
- 时间检查：每完成一个工作单元，检查时间片是否用完（shouldYield）
- 进度保存：如果时间片用完，保存当前进度（workInProgress）并让出主线程
- 优先级插队：检测到高优先级任务时，暂停当前任务，优先执行高优先级任务
- 任务恢复：高优先级任务完成后，从保存的进度继续执行之前的任务

对应的核心代码实现：

```js
// Fiber 架构的可中断更新（并发模式）
function workLoopConcurrent() {
  // 只要还有工作要做，并且时间片还没用完
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress); // ✅ 可以随时中断
  }
  // 如果 workInProgress 不为 null，说明时间片用完了
  // 工作会被自动调度到下一个时间片继续执行
}

// 对比：React 15 的同步更新（不可中断）
function workLoopSync() {
  // 一直执行到完成，无法中断
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress); // ❌ 必须执行完
  }
}
```

这就是 Fiber 架构的核心价值：通过将同步的递归更新（Stack Reconciler）改造成异步的可中断更新（Fiber Reconciler），让 React 能够更好地控制渲染过程，从而提升用户体验。React 16 奠定了这个基础架构，React 18 则进一步完善并默认启用了并发特性。

## Reconciler 和 Scheduler 的分工

在 React 的架构中，Reconciler（协调器）和 Scheduler（调度器）有着明确的分工：

### Scheduler（调度器）

Scheduler 是一个独立的包（`scheduler`），它不依赖于 React，可以被其他项目使用。它的核心是管理两个任务队列：

```ts
// scheduler/src/forks/Scheduler.js

// 调度中的队列（已经可以执行的任务）
var taskQueue = [];

// 等待队列（延迟执行的任务，还没到开始时间）
var timerQueue = [];
```

Scheduler 的主要职责：

1. 双队列管理：维护 taskQueue（调度中队列）和 timerQueue（等待队列），使用最小堆实现
2. 任务创建：通过 `unstable_scheduleCallback` 创建任务，根据开始时间决定入哪个队列
3. 任务转移：通过 `advanceTimers` 将到期的任务从 timerQueue 转移到 taskQueue
4. 任务执行：通过 `workLoop` 循环执行 taskQueue 中的任务
5. 时间切片：通过 `shouldYieldToHost` 判断是否应该让出主线程，每个时间片约 5ms
6. 异步调度：通过 MessageChannel 实现非阻塞的异步任务调度

Scheduler 的核心 API：

```js
import {
  unstable_scheduleCallback, // 调度一个任务
  unstable_cancelCallback, // 取消一个任务
  unstable_shouldYield, // 判断是否应该让出主线程
  unstable_ImmediatePriority, // 立即执行（-1ms）
  unstable_UserBlockingPriority, // 用户阻塞（250ms）
  unstable_NormalPriority, // 正常优先级（5000ms）
  unstable_LowPriority, // 低优先级（10000ms）
  unstable_IdlePriority, // 空闲优先级（永不过期）
} from "scheduler";
```

这五个优先级对应不同的过期时间（timeout）：

```ts
// 不同优先级对应的超时时间
var IMMEDIATE_PRIORITY_TIMEOUT = -1; // 立即过期
var USER_BLOCKING_PRIORITY_TIMEOUT = 250; // 250ms 后过期
var NORMAL_PRIORITY_TIMEOUT = 5000; // 5s 后过期
var LOW_PRIORITY_TIMEOUT = 10000; // 10s 后过期
var IDLE_PRIORITY_TIMEOUT = maxSigned31BitInt; // 永不过期（1073741823ms）
```

### Reconciler（协调器）

Reconciler 就是我们前面讲的 `beginWork` 和 `completeWork` 所在的模块，它的主要职责是：

1. Fiber 树的构建：创建、更新 fiber 节点
2. Diff 算法：对比新旧节点，找出差异
3. 副作用收集：标记哪些节点需要更新
4. 工作单元管理：将工作拆分成一个个小的工作单元

```js
// Reconciler 的核心函数
function performUnitOfWork(unitOfWork) {
  // 1. 执行 beginWork
  const next = beginWork(unitOfWork);

  // 2. 如果有子节点，继续处理子节点
  if (next !== null) {
    workInProgress = next;
    return;
  }

  // 3. 没有子节点，执行 completeWork
  completeUnitOfWork(unitOfWork);
}
```

### 两者如何协作

Reconciler 负责"做什么"，Scheduler 负责"何时做"。它们的协作流程如下：

![20260102111349](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102111349.png)

这个流程图展示了从用户触发更新到 Fiber 树构建完成的完整过程。接下来，我们将深入每个环节的实现细节。

## Scheduler 的双队列机制

在深入 Reconciler 如何利用 Scheduler 之前，我们需要先理解 Scheduler 内部的双队列机制。这是 Scheduler 能够支持延迟任务和优先级调度的基础。

Scheduler 维护了两个独立的任务队列，它们各司其职，共同支撑起整个任务调度系统：

```ts
// 调度中的队列：存放可以立即执行的任务
var taskQueue = [];

// 等待队列：存放延迟执行的任务（startTime > currentTime）
var timerQueue = [];
```

这两个队列的设计非常巧妙。taskQueue 中存放的是所有已经到达开始时间、可以立即执行的任务，它们按照 `expirationTime`（过期时间）排序，越早过期的任务优先级越高，这样可以优先处理那些快要过期的任务，避免任务饥饿。而 timerQueue 中存放的是那些还没到开始时间的延迟任务，它们按照 `startTime`（开始时间）排序，这样可以快速找到下一个即将开始的任务。

当我们创建一个新任务时，Scheduler 会根据任务的开始时间决定它应该进入哪个队列：

```ts
// 创建任务时的排序逻辑
if (startTime > currentTime) {
  // 延迟任务：按开始时间排序，放入 timerQueue
  newTask.sortIndex = startTime;
  push(timerQueue, newTask);
} else {
  // 立即任务：按过期时间排序，放入 taskQueue
  newTask.sortIndex = expirationTime;
  push(taskQueue, newTask);
}
```

这种设计让 Scheduler 既能处理需要立即执行的任务，也能支持像 `setTimeout` 那样的延迟执行功能。两个队列的底层实现都是最小堆（Min Heap），这保证了取出队首元素（最高优先级任务）的时间复杂度是 O(1)，插入和删除的时间复杂度是 O(log n)。

一个任务从创建到执行的完整生命周期如下图所示：

![20260102111522](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102111522.png)

从图中可以看出，任务的流转核心在于 `advanceTimers` 函数。这个函数就像一个"催化剂"，负责将时间到期的任务从 timerQueue 转移到 taskQueue。它的实现非常简洁但很重要：

```ts
// scheduler/src/forks/Scheduler.js

function advanceTimers(currentTime) {
  // 获取 timerQueue 中最早的任务（堆顶）
  let timer = peek(timerQueue);

  while (timer !== null) {
    if (timer.callback === null) {
      // 任务已被取消，直接移除
      pop(timerQueue);
    } else if (timer.startTime <= currentTime) {
      // 时间到了，该执行了！
      // 1. 从 timerQueue 移除
      pop(timerQueue);

      // 2. 更新排序标记（从 startTime 改为 expirationTime）
      timer.sortIndex = timer.expirationTime;

      // 3. 加入 taskQueue
      push(taskQueue, timer);
    } else {
      // 后面的任务时间还没到，直接返回
      return;
    }

    // 继续检查下一个
    timer = peek(timerQueue);
  }
}
```

这个函数的逻辑很清晰：从 timerQueue 的堆顶开始，逐个检查任务的开始时间。如果任务的 `startTime` 已经小于等于当前时间，说明这个任务可以执行了，就将它从 timerQueue 移除，并加入到 taskQueue 中。因为队列是按时间排序的，一旦遇到还没到时间的任务，就可以直接返回，后面的任务肯定都还没到时间。

`advanceTimers` 在三个关键时机被调用，确保任务能及时从等待队列转移到执行队列：

1. `workLoop` 开始时：确保所有到期的任务都进入 taskQueue
2. `workLoop` 每执行完一个任务后：检查是否有新的任务到期
3. `handleTimeout` 中：定时器触发时检查

为了更好地理解这个机制，我们来看一个具体的例子。假设我们创建了一个延迟 1000ms 执行的任务：

```js
// 假设当前时间是 1000ms
const task = unstable_scheduleCallback(
  NormalPriority,
  () => console.log("执行任务"),
  { delay: 1000 } // 延迟 1000ms 后执行
);
```

这个简单的调用背后，Scheduler 会执行一系列精心设计的操作。让我们一步步拆解整个执行流程：

```ts
// 第一步：计算任务的时间参数
const currentTime = 1000; // 当前时间戳
const startTime = currentTime + 1000; // 2000ms（延迟后的开始时间）
const timeout = 5000; // NormalPriority 对应的超时时间
const expirationTime = startTime + timeout; // 7000ms（任务过期时间）

// 第二步：创建任务对象
// 这个对象包含了任务执行所需的所有信息
const newTask = {
  id: 1,
  callback: () => console.log('执行任务'),
  priorityLevel: NormalPriority,
  startTime: 2000, // 什么时候开始
  expirationTime: 7000, // 什么时候过期
  sortIndex: 2000, // 使用 startTime 作为排序依据
};

// 第三步：任务入队
// 因为 startTime (2000) > currentTime (1000)
// 说明这是一个延迟任务，应该放入 timerQueue 等待
push(timerQueue, newTask);

// 第四步：设置定时器
// 计算需要等待的时间：startTime - currentTime = 1000ms
// 1000ms 后触发 handleTimeout，检查是否有任务到期
requestHostTimeout(handleTimeout, 1000);

// ============ 1000ms 后 ============

// 第五步：定时器触发
handleTimeout(2000); // currentTime = 2000
  ↓
// 第六步：检查到期任务
// handleTimeout 内部调用 advanceTimers
advanceTimers(2000);
  ↓
// 第七步：发现任务已到期
// timer.startTime (2000) <= currentTime (2000)
// 从 timerQueue 移除，加入 taskQueue
pop(timerQueue);
newTask.sortIndex = 7000; // 改用 expirationTime 排序
push(taskQueue, newTask);
  ↓
// 第八步：启动任务执行
// taskQueue 不为空，通过 MessageChannel 触发执行
requestHostCallback(flushWork);
  ↓
// 第九步：workLoop 执行任务
const callback = newTask.callback;
callback(false); // 最终执行：console.log('执行任务')
```

通过这个例子可以看出，Scheduler 的双队列机制让它能够像 `setTimeout` 一样支持延迟执行，但又更加高效和可控。最关键的是，延迟任务的执行同样遵循时间切片的规则，不会阻塞主线程。而且，如果在等待过程中有更高优先级的任务到来，延迟任务可以被打断或推迟，这是 `setTimeout` 做不到的。

## Reconciler 如何利用 Scheduler

在前面的 `render.md` 中，我们讲过 `scheduleUpdateOnFiber` 函数会根据优先级决定如何调度更新。现在我们来看看它是如何与 Scheduler 配合的。

当 React 需要更新组件时，不会立即开始渲染，而是先通过 `ensureRootIsScheduled` 这个关键函数来决定如何调度这次更新。这个函数就像一个智能调度员，它会检查当前是否已经有任务在执行，计算新任务的优先级，然后做出最合理的决策：是复用现有任务、取消旧任务重新调度，还是创建一个全新的任务。

这个函数的设计非常巧妙，它能够避免重复调度、支持任务插队，并且能够在同步和异步两种模式之间灵活切换。让我们来看看它的完整实现：

```ts
// react-reconciler/src/ReactFiberWorkLoop.js

function ensureRootIsScheduled(root: FiberRoot, currentTime: number) {
  // 1. 获取当前正在进行的任务
  const existingCallbackNode = root.callbackNode;

  // 2. 标记饿死的 lanes（长时间未执行的低优先级任务）
  markStarvedLanesAsExpired(root, currentTime);

  // 3. 获取下一个要处理的 lanes（优先级最高的）
  const nextLanes = getNextLanes(
    root,
    root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes
  );

  // 4. 如果没有待处理的 lanes，取消当前任务
  if (nextLanes === NoLanes) {
    if (existingCallbackNode !== null) {
      cancelCallback(existingCallbackNode); // 取消 Scheduler 中的任务
    }
    root.callbackNode = null;
    root.callbackPriority = NoLane;
    return;
  }

  // 5. 获取新任务的优先级
  const newCallbackPriority = getHighestPriorityLane(nextLanes);
  const existingCallbackPriority = root.callbackPriority;

  // 6. 如果优先级相同，复用当前任务（不需要重新调度）
  if (
    existingCallbackPriority === newCallbackPriority &&
    // 特殊情况：同步任务不能复用
    !(existingCallbackPriority === SyncLane && existingCallbackNode !== null)
  ) {
    return; // 复用现有任务，直接返回
  }

  // 7. 新任务优先级更高，取消旧任务
  if (existingCallbackNode != null) {
    cancelCallback(existingCallbackNode);
  }

  // 8. 根据优先级调度新任务
  let newCallbackNode;

  if (newCallbackPriority === SyncLane) {
    // 同步任务：立即执行，不通过 Scheduler
    if (root.tag === LegacyRoot) {
      // Legacy 模式
      scheduleLegacySyncCallback(performSyncWorkOnRoot.bind(null, root));
    } else {
      // Concurrent 模式
      scheduleSyncCallback(performSyncWorkOnRoot.bind(null, root));
    }
    // 微任务中执行
    scheduleMicrotask(flushSyncCallbacks);
    newCallbackNode = null;
  } else {
    // 异步任务：通过 Scheduler 调度

    // 8.1 将 Lane 优先级转换为 Scheduler 优先级
    let schedulerPriorityLevel;
    switch (lanesToEventPriority(nextLanes)) {
      case DiscreteEventPriority:
        schedulerPriorityLevel = ImmediatePriority;
        break;
      case ContinuousEventPriority:
        schedulerPriorityLevel = UserBlockingPriority;
        break;
      case DefaultEventPriority:
        schedulerPriorityLevel = NormalPriority;
        break;
      case IdleEventPriority:
        schedulerPriorityLevel = IdlePriority;
        break;
      default:
        schedulerPriorityLevel = NormalPriority;
        break;
    }

    // 8.2 调用 Scheduler 的 scheduleCallback 创建任务
    newCallbackNode = scheduleCallback(
      schedulerPriorityLevel,
      performConcurrentWorkOnRoot.bind(null, root) // 任务函数
    );
  }

  // 9. 保存新任务的信息
  root.callbackPriority = newCallbackPriority;
  root.callbackNode = newCallbackNode;
}
```

这个函数体现了 React 调度系统的四个核心设计理念。首先是任务复用机制：如果新任务和正在执行的任务优先级相同，就不需要重新调度，直接复用现有任务即可。这避免了不必要的调度开销，提高了性能。其次是任务插队机制：当有更高优先级的任务到来时，会立即取消低优先级任务（通过 `cancelCallback`），优先处理高优先级任务。这保证了用户交互等重要操作能够得到快速响应。

第三个设计理念是同步和异步的灵活切换。对于同步任务（`SyncLane`），React 不会通过 Scheduler 调度，而是直接放入微任务队列执行。这是因为同步任务通常是非常紧急的操作，需要立即完成。而对于异步任务，则会通过 Scheduler 进行调度，享受时间切片的好处。最后是优先级转换：React 内部使用 Lane 模型管理优先级，而 Scheduler 使用自己的优先级系统。`ensureRootIsScheduled` 负责在两者之间进行转换，让两个系统能够无缝协作。

当任务被成功调度后，Scheduler 会在合适的时机调用 `performConcurrentWorkOnRoot` 函数来执行实际的渲染工作。这个函数是 Reconciler 和 Scheduler 协作的另一个关键节点：

```ts
// react-reconciler/src/ReactFiberWorkLoop.js

function performConcurrentWorkOnRoot(root, didTimeout) {
  // 1. 获取当前要处理的 lanes
  const lanes = getNextLanes(
    root,
    root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes
  );

  if (lanes === NoLanes) {
    return null; // 没有工作要做
  }

  // 2. 判断是否应该同步渲染
  // - 如果包含过期的 lanes（饿死的任务）
  // - 或者 Scheduler 告诉我们超时了（didTimeout = true）
  // - 或者包含同步 lanes
  const shouldTimeSlice =
    !includesBlockingLane(root, lanes) &&
    !includesExpiredLane(root, lanes) &&
    !didTimeout;

  // 3. 执行渲染工作
  let exitStatus = shouldTimeSlice
    ? renderRootConcurrent(root, lanes) // 可中断渲染
    : renderRootSync(root, lanes); // 同步渲染

  // 4. 处理渲染结果
  if (exitStatus !== RootInProgress) {
    // 渲染完成或出错

    if (exitStatus === RootErrored) {
      // 出错了，重新渲染
      // ...
    }

    if (exitStatus === RootFatalErrored) {
      // 致命错误
      // ...
    }

    if (exitStatus === RootDidNotComplete) {
      // 被挂起（Suspense）
      markRootSuspended(root, lanes);
    } else {
      // 渲染完成，准备提交
      const finishedWork = root.current.alternate;
      root.finishedWork = finishedWork;
      root.finishedLanes = lanes;

      // 进入 commit 阶段
      finishConcurrentRender(root, exitStatus, lanes);
    }
  }

  // 5. 确保根节点被调度（可能还有剩余工作）
  ensureRootIsScheduled(root, now());

  // 6. 返回值决定 Scheduler 是否继续调度这个任务
  if (root.callbackNode === originalCallbackNode) {
    // 还有工作要做，继续调度
    return performConcurrentWorkOnRoot.bind(null, root);
  }
  return null; // 工作完成
}
```

这个函数最关键的地方在于它的返回值设计。如果返回 `null`，表示任务已经完成，Scheduler 会将这个任务从队列中移除，不再调度。如果返回一个函数（通常是 `performConcurrentWorkOnRoot` 自己的引用），表示任务还没有完成，Scheduler 会保留这个任务，在下一个时间片继续执行。这就是前面讲的 continuationCallback 机制的具体应用。

函数内部有一个重要的判断逻辑：`shouldTimeSlice`。并不是所有的并发任务都可以使用时间切片，有三种情况必须同步执行。第一种是包含阻塞型 lanes 的任务，这些任务通常是用户输入等高优先级操作，需要立即完成。第二种是包含过期 lanes 的任务，这些是长时间未执行的低优先级任务，为了避免饥饿，必须强制执行。第三种是 Scheduler 通过 `didTimeout` 参数告诉 Reconciler 这个任务已经超时了，也必须同步执行完成。只有不满足这三种情况的任务，才会使用 `renderRootConcurrent` 进行可中断渲染。

另外需要注意的是，即使渲染完成或出错，函数最后还是会调用 `ensureRootIsScheduled`。这是因为在渲染过程中可能产生了新的更新，或者还有其他优先级的任务需要处理。通过再次调用 `ensureRootIsScheduled`，可以确保所有待处理的更新都能被正确调度。

## renderRootConcurrent：可中断的渲染

当 `performConcurrentWorkOnRoot` 决定使用可中断渲染后，真正执行 Fiber 树构建工作的就是 `renderRootConcurrent` 函数。这个函数是整个可中断渲染机制的入口，它负责准备渲染环境、启动工作循环、处理错误，并根据渲染结果返回相应的退出状态。

```ts
// react-reconciler/src/ReactFiberWorkLoop.js

function renderRootConcurrent(root: FiberRoot, lanes: Lanes) {
  const prevExecutionContext = executionContext;
  executionContext |= RenderContext;

  // 1. 如果是新的渲染任务，需要准备一个新的 stack
  if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) {
    // 准备新的 workInProgress 树
    prepareFreshStack(root, lanes);
  }

  // 2. 进入工作循环
  do {
    try {
      workLoopConcurrent(); // 可中断的工作循环
      break;
    } catch (thrownValue) {
      // 处理错误
      handleError(root, thrownValue);
    }
  } while (true);

  // 3. 重置执行上下文
  executionContext = prevExecutionContext;

  // 4. 返回退出状态
  if (workInProgress !== null) {
    // 还有未完成的工作（被中断了）
    return RootInProgress;
  } else {
    // 工作完成
    workInProgressRoot = null;
    workInProgressRootRenderLanes = NoLanes;
    return workInProgressRootExitStatus;
  }
}
```

这个函数有一个很重要的判断：检查当前渲染的根节点和 lanes 是否和上次一样。如果不一样，说明这是一个全新的渲染任务（或者之前的任务被取消了），需要通过 `prepareFreshStack` 准备一个全新的 workInProgress 树。如果一样，说明是从上次中断的地方继续执行，`workInProgress` 已经指向了正确的位置，可以直接继续。

函数使用 do-while 循环包裹 `workLoopConcurrent`，这样可以捕获工作循环中抛出的错误。如果发生错误，会调用 `handleError` 处理，然后继续循环。只有当 `workLoopConcurrent` 正常返回时，才会 break 退出循环。

最后的返回值非常关键。如果 `workInProgress` 不为 null，说明还有未完成的工作，返回 `RootInProgress`；如果为 null，说明整棵 Fiber 树都构建完成了，返回具体的退出状态。这个返回值会影响 `performConcurrentWorkOnRoot` 的后续处理。

真正实现可中断渲染的核心是 `workLoopConcurrent` 函数：

```ts
// react-reconciler/src/ReactFiberWorkLoop.js

function workLoopConcurrent() {
  // 只要有工作要做，并且时间片还没用完
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

这个函数虽然只有短短几行，却是整个可中断渲染的精髓所在。它的循环条件有两个：`workInProgress !== null` 表示还有工作要做，`!shouldYield()` 表示时间片还没用完。两个条件都满足才会继续执行 `performUnitOfWork`。一旦 `shouldYield()` 返回 true，循环就会立即退出，当前的 `workInProgress` 会被保存下来，等待下一个时间片继续执行。

对比同步渲染的工作循环就能看出区别：

```ts
function workLoopSync() {
  // 一直执行，直到完成
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}
```

同步渲染只有一个循环条件，只要还有工作就一直执行，不会中途退出。这就是 React 15 及之前版本渲染卡顿的根本原因。

两者的执行流程对比如下：

![20260102195954](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102195954.png)

从图中可以看出，并发渲染多了一个 `shouldYield` 的判断分支。正是这个看似简单的判断，让 React 拥有了时间切片和可中断渲染的能力。

那么 `shouldYield()` 内部是如何判断是否应该让出主线程的呢？这就要看 Scheduler 提供的 `shouldYieldToHost` 函数。这个函数是 Scheduler 中最核心的函数之一，React 会在每次 `performUnitOfWork` 后调用它。它的判断逻辑非常精巧，考虑了时间片、用户输入、任务优先级等多种因素：

```ts
// scheduler/src/forks/Scheduler.js

// 帧间隔：5ms（默认值）
let frameInterval = frameYieldMs; // 5ms

// 连续输入的间隔：50ms
const continuousInputInterval = continuousYieldMs; // 50ms

// 最大间隔：300ms
const maxInterval = maxYieldMs; // 300ms

// 记录任务开始的时间
let startTime = -1;

// 是否需要绘制
let needsPaint = false;

function shouldYieldToHost() {
  // 1. 计算已经过去的时间
  const timeElapsed = getCurrentTime() - startTime;

  // 2. 如果时间还没超过 5ms，不需要让出
  if (timeElapsed < frameInterval) {
    return false;
  }

  // 3. 启用了 isInputPending API（浏览器原生能力）
  if (enableIsInputPending) {
    // 3.1 如果需要绘制，立即让出
    if (needsPaint) {
      return true;
    }

    // 3.2 时间在 5ms ~ 50ms 之间
    if (timeElapsed < continuousInputInterval) {
      // 检查是否有离散输入事件（click、keydown等）
      if (isInputPending !== null) {
        return isInputPending(); // 有输入就让出
      }
    }
    // 3.3 时间在 50ms ~ 300ms 之间
    else if (timeElapsed < maxInterval) {
      // 检查是否有任何输入事件（包括连续输入，如 mousemove）
      if (isInputPending !== null) {
        return isInputPending(continuousOptions);
      }
    }
    // 3.4 时间超过 300ms，必须让出
    else {
      return true;
    }
  }

  // 4. 不支持 isInputPending，时间超过 5ms 就让出
  return true;
}

export { shouldYieldToHost as unstable_shouldYield };
```

这个函数的设计体现了四个层次的渐进式优化策略，每一层都对应不同的时间阈值和不同的用户体验目标：

![20260102200240](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102200240.png)

第一层是基础时间切片（5ms）。这个 5ms 的设定来自于一个简单的计算：在 60fps 的屏幕上，每帧约 16.6ms。React 用 5ms 执行 JavaScript 任务，剩余 11.6ms 留给浏览器做布局、绘制、合成等渲染工作。这个比例保证了 React 的渲染工作不会影响页面的流畅度。如果任务执行时间还没超过 5ms，就继续执行，不需要让出。

第二层是输入响应优化（5ms ~ 50ms）。在这个时间窗口内，React 会通过浏览器的 `navigator.scheduling.isInputPending()` API 检查是否有离散输入事件（如点击、按键）等待处理。这是一个非常巧妙的设计：虽然时间片还没用完，但如果检测到用户输入，就立即让出主线程，优先响应用户操作。这个 API 是非阻塞的，不会影响性能。

第三层是连续输入处理（50ms ~ 300ms）。在这个时间窗口内，除了检查离散输入，还会检查连续输入事件（如鼠标移动、滚动）。通过传入 `{ includeContinuous: true }` 选项，`isInputPending` 会检查更广泛的输入事件。这保证了即使是连续的用户交互，也能得到及时响应。

第四层是强制让出（>300ms）。如果一个任务执行超过 300ms，无论如何都必须让出主线程。这是一个保底机制，防止某些复杂任务长时间占用主线程，导致页面完全无响应。

关于 `isInputPending` API，这是一个实验性的浏览器 API（Chrome 87+），React 通过特性检测来使用它：

```ts
const isInputPending =
  typeof navigator !== "undefined" &&
  navigator.scheduling !== undefined &&
  navigator.scheduling.isInputPending !== undefined
    ? navigator.scheduling.isInputPending.bind(navigator.scheduling)
    : null;

// 检查离散输入（click、keydown等）
isInputPending();

// 检查所有输入（包括 mousemove、scroll等）
const continuousOptions = { includeContinuous: true };
isInputPending(continuousOptions);
```

如果浏览器不支持这个 API，`shouldYieldToHost` 会退化到基础的时间切片模式，只要超过 5ms 就让出。虽然体验稍差，但仍然比完全不可中断要好很多。

理解了 `shouldYieldToHost` 如何判断是否让出主线程后，我们再来看看 Scheduler 的 `workLoop` 函数。这是 Scheduler 的心脏，负责循环执行 taskQueue 中的任务，并处理任务的中断与恢复：

```ts
// scheduler/src/forks/Scheduler.js

function workLoop(hasTimeRemaining, initialTime) {
  let currentTime = initialTime;

  // 1. 先把过期的任务从 timerQueue 移到 taskQueue
  advanceTimers(currentTime);

  // 2. 取出最高优先级的任务（堆顶）
  currentTask = peek(taskQueue);

  // 3. 循环处理任务队列
  while (
    currentTask !== null &&
    !(enableSchedulerDebugging && isSchedulerPaused) // 调试暂停标志
  ) {
    // 3.1 检查是否应该中断
    if (
      currentTask.expirationTime > currentTime && // 任务还没过期
      (!hasTimeRemaining || shouldYieldToHost()) // 并且应该让出主线程
    ) {
      // 时间片用完了，退出循环，保存进度
      break;
    }

    // 3.2 取出任务的回调函数
    const callback = currentTask.callback;

    if (typeof callback === "function") {
      // 3.3 清空 callback，防止重复执行
      currentTask.callback = null;

      // 3.4 设置当前执行任务的优先级（全局变量）
      currentPriorityLevel = currentTask.priorityLevel;

      // 3.5 判断任务是否超时
      const didUserCallbackTimeout = currentTask.expirationTime <= currentTime;

      // 3.6 执行任务回调（这里是 performConcurrentWorkOnRoot）
      //     如果任务没有执行完，会返回一个新的函数（continuationCallback）
      const continuationCallback = callback(didUserCallbackTimeout);

      // 3.7 更新当前时间
      currentTime = getCurrentTime();

      // 3.8 检查任务是否完成
      if (typeof continuationCallback === "function") {
        // 任务还没完成，返回了一个新函数
        // 把这个函数保存到 currentTask.callback，等待下次执行
        currentTask.callback = continuationCallback;
      } else {
        // 任务完成了，从队列中移除
        if (currentTask === peek(taskQueue)) {
          pop(taskQueue);
        }
      }

      // 3.9 再次检查 timerQueue，看是否有新的任务到期
      advanceTimers(currentTime);
    } else {
      // callback 不是函数，说明任务已被取消，直接移除
      pop(taskQueue);
    }

    // 3.10 取出下一个最高优先级的任务
    currentTask = peek(taskQueue);
  }

  // 4. 返回值决定是否需要继续调度
  if (currentTask !== null) {
    // 还有任务未完成，返回 true，告诉调度系统继续调度
    return true;
  } else {
    // taskQueue 空了，检查 timerQueue
    const firstTimer = peek(timerQueue);
    if (firstTimer !== null) {
      // timerQueue 中还有任务，设置定时器等待
      requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
    }
    // 返回 false，当前没有任务需要执行
    return false;
  }
}
```

`workLoop` 的执行逻辑可以用下面的流程图表示：

![20260102200512](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102200512.png)

这个流程图清晰地展示了 `workLoop` 的核心逻辑。让我们逐个分析其中的关键设计：

第一个关键点是任务中断的判断逻辑：

```ts
if (
  currentTask.expirationTime > currentTime && // 任务还没过期
  (!hasTimeRemaining || shouldYieldToHost()) // 时间片用完或应该让出
) {
  break; // 退出循环
}
```

这段代码体现了 React 对任务过期的特殊处理。判断条件是一个 AND 关系：只有当任务还没过期（`expirationTime > currentTime`），并且时间片用完或应该让出时，才会中断任务。换句话说，如果任务已经过期了（`expirationTime <= currentTime`），即使时间片用完了，也要继续执行，直到任务完成。这保证了过期的任务一定会被执行，不会因为时间切片而被无限期推迟，这是解决任务饥饿问题的关键机制。

第二个关键点是任务恢复机制，也就是我们前面多次提到的 continuationCallback：

```ts
// 执行任务
const continuationCallback = callback(didUserCallbackTimeout);

if (typeof continuationCallback === "function") {
  // 任务返回了一个函数，说明还没完成
  currentTask.callback = continuationCallback;
} else {
  // 任务完成，从队列中移除
  if (currentTask === peek(taskQueue)) {
    pop(taskQueue);
  }
}
```

这是 React 实现可中断渲染的核心机制。当 Scheduler 调用 `callback`（实际是 `performConcurrentWorkOnRoot`）时，这个函数会执行一部分渲染工作。如果时间片用完了还没渲染完，`performConcurrentWorkOnRoot` 会返回自己的引用（一个函数），Scheduler 检测到返回值是函数，就知道任务还没完成，会把这个函数保存到 `currentTask.callback`。下次时间片到来时，会再次执行这个函数，从上次中断的地方继续。这种设计让任务可以被拆分成多个时间片执行，而不需要每次都从头开始。

第三个关键点是全局优先级的维护。在执行任务前，Scheduler 会设置一个全局变量：

```ts
currentPriorityLevel = currentTask.priorityLevel;
```

这个全局变量很重要，它让任务执行过程中的任何代码都能获取到当前的优先级。在 React 中，这个优先级会影响很多决策。比如在 bailout 优化中，React 会检查当前优先级是否足够高，如果优先级不高，就可以跳过某些组件的渲染。再比如在 `useState` 的实现中，也需要根据当前优先级决定是否应该触发重新渲染。

第四个关键点是双队列的协同工作。注意 `advanceTimers` 在 `workLoop` 中被调用了两次：

```ts
// 循环开始时检查
advanceTimers(currentTime);

// 每执行完一个任务后再次检查
advanceTimers(currentTime);
```

第一次调用确保循环开始前，所有到期的任务都已经从 timerQueue 转移到 taskQueue。第二次调用是在每个任务执行完后，因为任务执行可能花费了一些时间，这段时间内可能有新的延迟任务到期了，需要及时转移到 taskQueue。这种设计保证了延迟任务能够得到及时处理。

第五个关键点是返回值的含义。`workLoop` 的返回值决定了 Scheduler 的后续行为：

```ts
if (currentTask !== null) {
  return true; // 还有任务，继续调度
} else {
  return false; // 没有任务了
}
```

返回 `true` 表示 taskQueue 中还有未完成的任务，`performWorkUntilDeadline` 会继续通过 MessageChannel 调度下一个宏任务。返回 `false` 表示当前没有任务需要执行，调度暂时停止。但即使 taskQueue 为空，如果 timerQueue 中还有任务，也会通过 `requestHostTimeout` 设置定时器，等待下一个任务到期。

## Scheduler 的 MessageChannel 实现

在讲 Scheduler 如何实现时间切片之前，我们先来理解一个核心问题：为什么 React 选择 MessageChannel 而不是更常见的 setTimeout？这个选择背后体现了 React 团队对性能的极致追求。

`setTimeout` 虽然是最常用的异步 API，但它有三个致命的缺陷，导致无法满足时间切片的要求：

1. 最小延迟时间：即使设置 `setTimeout(fn, 0)`，浏览器也会有 4ms 的最小延迟
2. 嵌套限制：如果 setTimeout 嵌套超过 5 层，延迟会被强制设为 4ms
3. 不够精确：setTimeout 的触发时间不够精确，可能影响渲染帧率

我们可以通过一个简单的实验来验证 setTimeout 的嵌套限制：

```js
// setTimeout 的问题演示
let count = 0;
function test() {
  console.log(count++, Date.now());
  if (count < 10) {
    setTimeout(test, 0);
  }
}
test();
```

在浏览器环境中运行这段代码，实际输出结果如下图所示：

![20260102201839](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102201839.png)

从实际输出可以看到一个有趣的现象：前 7 次调用（索引 0-6）的时间戳完全相同（1767356288771），说明它们几乎在同一毫秒内完成，执行非常快。但从第 8 次调用（索引 7）开始，每次间隔就变成了 4-5ms。这正是浏览器对 `setTimeout` 嵌套的限制在起作用。

根据 HTML 规范，当 `setTimeout` 嵌套层级超过 5 层后，浏览器会强制设置 4ms 的最小延迟。这个限制是为了防止恶意脚本通过无限嵌套 setTimeout 占用浏览器资源。但对于 React Scheduler 这种需要频繁、快速调度任务的场景来说，这个限制是致命的。

想象一下，如果 React 使用 `setTimeout` 实现时间切片，每个时间片默认 5ms。一旦嵌套超过 5 层（这在实际渲染中很容易发生），每次调度就要额外等待 4ms，导致调度延迟不可控，严重影响渲染性能和用户体验。这就是为什么 React 必须寻找更好的替代方案。

相比之下，`MessageChannel` 是一个完美的替代方案。它同样是一个宏任务，但完全没有 setTimeout 的限制：

1. 无最小延迟：MessageChannel 的 postMessage 没有最小延迟限制
2. 无嵌套限制：不会因为嵌套层数而增加延迟
3. 优先级适中：在微任务之后、其他宏任务（如 I/O、UI 渲染）之前执行

MessageChannel 的基本用法非常简单，它创建一对连接的端口，可以在两个端口之间传递消息：

```js
// MessageChannel 的使用
const channel = new MessageChannel();
channel.port1.onmessage = () => {
  console.log("MessageChannel callback");
};
channel.port2.postMessage(null);

// 执行顺序：
// 1. 同步代码
// 2. 微任务（Promise、queueMicrotask）
// 3. MessageChannel（宏任务）
// 4. setTimeout（宏任务）
// 5. UI 渲染
```

MessageChannel 的执行时机恰到好处：它在微任务之后执行，保证了 Promise 等高优先级任务先完成；但又在 UI 渲染之前执行，可以及时响应用户交互。这种优先级设计非常适合用来实现时间切片。

理解了 MessageChannel 的优势后，我们来看看 Scheduler 是如何利用它来实现异步调度的。Scheduler 的 MessageChannel 实现是整个时间切片机制的基础，代码虽然不长，但设计非常精妙：

```ts
// scheduler/src/forks/Scheduler.js

// 全局变量
let isMessageLoopRunning = false; // 标记消息轮询是否正在运行
let scheduledHostCallback = null; // 保存要执行的回调（flushWork）
let taskTimeoutID = -1; // 定时器 ID

// 帧间隔：5ms
let frameInterval = frameYieldMs;

// 记录任务开始时间（用于 shouldYieldToHost）
let startTime = -1;

// 是否需要绘制
let needsPaint = false;

// performWorkUntilDeadline：执行工作直到截止时间
const performWorkUntilDeadline = () => {
  if (scheduledHostCallback !== null) {
    const currentTime = getCurrentTime();

    // 记录开始时间（供 shouldYieldToHost 使用）
    startTime = currentTime;

    // 标记有剩余时间（这是一个新的时间片）
    const hasTimeRemaining = true;

    // 标记是否还有更多工作
    let hasMoreWork = true;

    try {
      // 执行 scheduledHostCallback（实际是 flushWork）
      // flushWork 内部会调用 workLoop
      hasMoreWork = scheduledHostCallback(hasTimeRemaining, currentTime);
    } finally {
      if (hasMoreWork) {
        // 还有工作要做，继续调度下一个时间片
        schedulePerformWorkUntilDeadline();
      } else {
        // 工作完成，重置状态
        isMessageLoopRunning = false;
        scheduledHostCallback = null;
      }
    }
  } else {
    // 没有回调，重置状态
    isMessageLoopRunning = false;
  }

  // 重置绘制标记
  needsPaint = false;
};

// schedulePerformWorkUntilDeadline：调度执行工作的函数
let schedulePerformWorkUntilDeadline;

if (typeof localSetImmediate === "function") {
  // Node.js 环境：使用 setImmediate（优先级最高）
  schedulePerformWorkUntilDeadline = () => {
    localSetImmediate(performWorkUntilDeadline);
  };
} else if (typeof MessageChannel !== "undefined") {
  // 浏览器环境：使用 MessageChannel（推荐）
  const channel = new MessageChannel();
  const port = channel.port2;

  // 监听 port1 的消息
  channel.port1.onmessage = performWorkUntilDeadline;

  // 发送消息触发执行
  schedulePerformWorkUntilDeadline = () => {
    port.postMessage(null);
  };
} else {
  // 降级方案：使用 setTimeout
  schedulePerformWorkUntilDeadline = () => {
    localSetTimeout(performWorkUntilDeadline, 0);
  };
}

// requestHostCallback：请求执行回调
function requestHostCallback(callback) {
  // 保存回调函数（flushWork）
  scheduledHostCallback = callback;

  if (!isMessageLoopRunning) {
    // 标记消息轮询开始
    isMessageLoopRunning = true;

    // 触发执行
    schedulePerformWorkUntilDeadline();
  }
}

// requestHostTimeout：请求延迟执行
function requestHostTimeout(callback, ms) {
  taskTimeoutID = localSetTimeout(() => {
    callback(getCurrentTime());
  }, ms);
}

// cancelHostTimeout：取消延迟执行
function cancelHostTimeout() {
  localClearTimeout(taskTimeoutID);
  taskTimeoutID = -1;
}
```

这段代码的核心流程可以用下图直观展示：

![20260102200734](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102200734.png)

从图中可以清楚地看到三个关键环节：

左侧是 `requestHostCallback` 的流程。当 Reconciler 调用这个函数时，会先保存回调函数（`scheduledHostCallback = flushWork`），然后检查 `isMessageLoopRunning` 标志。如果消息轮询还没有启动，就通过 `port.postMessage(null)` 触发 MessageChannel。这个 `isMessageLoopRunning` 标志非常重要，它防止了重复调度，确保同一时间只有一个消息轮询在运行。

中间展示了 MessageChannel 的通信机制。port2 发送消息，port1 接收消息并触发 `onmessage` 回调，从而执行 `performWorkUntilDeadline`。这种通过消息传递触发回调的方式，巧妙地利用了浏览器的事件循环机制。

右侧是 `performWorkUntilDeadline` 的执行流程。它首先设置截止时间（`deadline = now + 5ms`），然后调用 `scheduledHostCallback`（实际是 `flushWork`）。执行完成后，根据 `hasMoreWork` 的返回值决定是否继续调度下一个时间片。这就是一个完整的时间片的生命周期。

图中还标注了两个关键的疑问点："But How?" 和 "what happened?"。这正是我们接下来要详细讲解的：`scheduledHostCallback` 内部是如何判断 `hasMoreWork` 的？如果 `isMessageLoopRunning` 已经是 true 会发生什么？

让我们结合完整的调度流程来理解这些疑问：

现在我们来深入分析 `scheduledHostCallback`（也就是 `flushWork`）是如何工作的，以及整个调度系统的两个执行入口。

Scheduler 有两个主要的执行入口，它们分别处理不同类型的任务：`flushWork` 负责执行 taskQueue 中的立即任务，`handleTimeout` 负责处理 timerQueue 中的延迟任务。理解这两个函数的配合，就能完全理解 Scheduler 的调度机制。

先来看 `flushWork`，它是 MessageChannel 触发后真正执行任务的函数：

```ts
// scheduler/src/forks/Scheduler.js

function flushWork(hasTimeRemaining, initialTime) {
  // 1. 取消定时器（因为要开始执行了）
  isHostCallbackScheduled = false;
  if (isHostTimeoutScheduled) {
    // 不需要再等待延迟任务进入队列了
    isHostTimeoutScheduled = false;
    cancelHostTimeout();
  }

  // 2. 标记正在执行
  isPerformingWork = true;

  // 3. 保存当前优先级
  const previousPriorityLevel = currentPriorityLevel;

  try {
    // 4. 执行 workLoop（核心工作循环）
    return workLoop(hasTimeRemaining, initialTime);
  } finally {
    // 5. 重置状态
    currentTask = null;
    currentPriorityLevel = previousPriorityLevel;
    isPerformingWork = false;
  }
}
```

`flushWork` 的设计体现了"设置-执行-恢复"的经典模式。首先取消定时器（因为已经开始执行了，不需要等待），标记正在执行（`isPerformingWork = true`），保存当前优先级。然后调用 `workLoop` 执行实际的任务。最后在 `finally` 块中恢复状态，确保即使出错也能正确清理。这个返回值就是 `workLoop` 的返回值，表示是否还有更多工作要做。

与 `flushWork` 配合工作的是 `handleTimeout`，它专门处理延迟任务：

```ts
// scheduler/src/forks/Scheduler.js

function handleTimeout(currentTime) {
  // 1. 重置定时器状态
  isHostTimeoutScheduled = false;

  // 2. 检查 timerQueue，将到期任务移到 taskQueue
  advanceTimers(currentTime);

  // 3. 判断是否已启动调度
  if (!isHostCallbackScheduled) {
    if (peek(taskQueue) !== null) {
      // taskQueue 不为空，开始执行
      isHostCallbackScheduled = true;
      requestHostCallback(flushWork);
    } else {
      // taskQueue 为空，继续等待下一个延迟任务
      const firstTimer = peek(timerQueue);
      if (firstTimer !== null) {
        // 计算距离下一个任务还有多久
        const msUntilNext = firstTimer.startTime - currentTime;
        // 设置定时器，到时候再触发 handleTimeout
        requestHostTimeout(handleTimeout, msUntilNext);
      }
    }
  }
}
```

`handleTimeout` 是通过 `setTimeout` 定时器触发的，它的职责是检查 timerQueue 中是否有任务到期。首先重置定时器状态，然后调用 `advanceTimers` 将到期的任务转移到 taskQueue。如果转移后 taskQueue 不为空，就通过 `requestHostCallback` 启动 MessageChannel 调度；如果 taskQueue 仍然为空，说明所有任务都还没到时间，就继续设置定时器等待下一个任务。

这种设计让 Scheduler 能够优雅地处理两种任务：立即任务通过 MessageChannel 快速执行，延迟任务通过 setTimeout 在合适的时机转移到 taskQueue。两种机制互不干扰，配合工作。

这两个函数的调用关系可以用下图表示：

从图中可以清楚地看到整个调度系统的两条执行路径：

立即任务路径（蓝色）：`unstable_scheduleCallback` → `push taskQueue` → `requestHostCallback` → `MessageChannel` → `performWorkUntilDeadline` → `flushWork` → `workLoop`。这条路径最快，通过 MessageChannel 在下一个宏任务就开始执行。

延迟任务路径（橙色）：`unstable_scheduleCallback` → `push timerQueue` → `requestHostTimeout` → `setTimeout 定时器` → `handleTimeout` → `advanceTimers` → 如果到期则转入立即任务路径。这条路径需要等待定时器触发，但一旦到期就会立即转入快速通道。

两条路径在 `workLoop` 汇合，执行实际的任务。如果任务没有完成，会继续通过 MessageChannel 调度下一个时间片；如果任务完成了，会检查 timerQueue 是否还有任务，有的话就设置定时器等待。

从图中可以清楚地看到整个调度系统的两条执行路径。立即任务通过 MessageChannel 在下一个宏任务就开始执行，而延迟任务需要等待定时器触发，但一旦到期就会立即转入快速通道。两条路径最终都在 workLoop 汇合执行实际的任务。这种统一的执行模型让 Scheduler 的实现非常简洁和高效。

## 完整的时间切片流程

现在我们把所有的知识点串起来，看看从用户触发更新到最终完成渲染的完整流程：

![20260102203547](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102203547.png)

这个流程图展示了从用户触发更新到最终完成渲染的完整过程。需要特别说明的是，在 React 18 中：

1. 默认并发模式：普通的 `useState`、`setState` 等更新默认都是异步的，走右侧的并发渲染路径（绿色部分），通过 Scheduler 进行时间切片
2. 同步渲染的例外：只有以下场景才会走左侧的同步路径（黄色部分）：
   - 显式使用 `flushSync` 包裹的更新
   - 某些离散事件（如 `click`）在特定条件下的高优先级更新
   - `root.render()` 的首次渲染（Legacy 模式）

并发渲染的核心流程是：

1. `ensureRootIsScheduled` 根据 Lane 优先级决定调度方式，大多数情况下使用 `scheduleCallback`
2. 通过 Scheduler 的 `scheduleCallback` 创建任务并加入 taskQueue
3. MessageChannel 在下一个宏任务触发 `performWorkUntilDeadline`，开始执行工作循环
4. `workLoopConcurrent` 循环执行 `performUnitOfWork`，每次执行后检查 `shouldYield()`
5. 如果时间片用完，保存当前进度（`workInProgress`），返回 continuationCallback
6. Scheduler 通过 MessageChannel 继续调度下一个时间片，从上次的进度继续执行
7. 重复步骤 4-6，直到整棵 Fiber 树构建完成，进入 commit 阶段

这就是 React 18 实现时间切片和可中断渲染的完整机制。通过默认启用并发特性，React 能够在保证渲染正确性的同时，为绝大多数场景提供流畅的用户体验。

## 如何恢复中断的工作

React 能够准确地从上次中断的地方继续执行，关键在于几个全局变量的协同工作：

```ts
// react-reconciler/src/ReactFiberWorkLoop.js

let workInProgressRoot: FiberRoot | null = null; // 当前正在处理的根节点
let workInProgress: Fiber | null = null; // 当前正在处理的 fiber 节点
let workInProgressRootRenderLanes: Lanes = NoLanes; // 当前正在处理的 lanes
let workInProgressRootExitStatus: RootExitStatus = RootInProgress; // 退出状态
```

这套机制就像阅读时使用的书签系统。当时间片用完时，`workInProgress` 保存了下一个待处理的 Fiber 节点位置，`workInProgressRoot` 和 `workInProgressRootRenderLanes` 则记录了当前的渲染上下文。下一个时间片开始时，`renderRootConcurrent` 会检查这些变量：

```ts
function renderRootConcurrent(root: FiberRoot, lanes: Lanes) {
  // 检查是否是同一个渲染任务
  if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) {
    prepareFreshStack(root, lanes); // 不同任务，重新开始
  }
  // 相同任务，workInProgress 已经指向了上次中断的位置，直接继续
  workLoopConcurrent();
}
```

如果根节点或优先级发生变化（说明有新任务插队），就需要通过 `prepareFreshStack` 重新准备；否则直接从书签位置继续执行。这种设计使得 React 既能支持任务中断恢复，又能快速响应高优先级更新。

## 高优先级任务插队

React 并发模式最核心的能力之一，就是让高优先级任务能够打断低优先级任务的执行。设想这样一个场景：用户通过 `startTransition` 触发了一个包含 10000 个列表项的渲染，正在第 3 个时间片执行到第 500 个节点时，用户点击了页面上的按钮想要更新计数器。如果 React 必须等列表渲染完才能响应，用户会明显感觉到卡顿。

React 通过 `ensureRootIsScheduled` 函数的智能调度来解决这个问题。每次有新的更新进来，这个函数都会重新评估所有待处理的 lanes，决定接下来应该执行哪个任务：

```ts
function ensureRootIsScheduled(root: FiberRoot, currentTime: number) {
  const existingCallbackNode = root.callbackNode;

  // 标记过期的 lanes
  markStarvedLanesAsExpired(root, currentTime);

  // 获取下一个要处理的 lanes（最高优先级）
  const nextLanes = getNextLanes(
    root,
    root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes
  );

  if (nextLanes === NoLanes) {
    // 没有待处理的工作
    if (existingCallbackNode !== null) {
      cancelCallback(existingCallbackNode);
    }
    root.callbackNode = null;
    return;
  }

  const newCallbackPriority = getHighestPriorityLane(nextLanes);
  const existingCallbackPriority = root.callbackPriority;

  // 如果优先级相同，复用现有任务
  if (existingCallbackPriority === newCallbackPriority) {
    return;
  }

  // 新任务优先级不同，取消旧任务
  if (existingCallbackNode != null) {
    cancelCallback(existingCallbackNode);
  }

  // 根据优先级调度新任务
  let newCallbackNode;
  if (includesSyncLane(nextLanes)) {
    // 同步任务：使用微任务调度
    scheduleSyncCallback(performSyncWorkOnRoot.bind(null, root));
    scheduleMicrotask(flushSyncCallbacks);
    newCallbackNode = null;
  } else {
    // 异步任务：使用 Scheduler 调度
    const schedulerPriority = lanesToEventPriority(nextLanes);
    newCallbackNode = scheduleCallback(
      schedulerPriority,
      performConcurrentWorkOnRoot.bind(null, root)
    );
  }

  root.callbackPriority = newCallbackPriority;
  root.callbackNode = newCallbackNode;
}
```

当高优先级更新（如点击按钮）打断低优先级渲染（TransitionLane）时，执行流程如下：

![20260102203932](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102203932.png)

这套机制体现了三个关键的设计理念：

第一，任务可抢占性。`ensureRootIsScheduled` 在每次更新时都会通过 `getNextLanes` 重新计算优先级，并与当前正在执行的任务优先级比较。如果发现新任务优先级更高，会立即调用 `cancelCallback` 取消当前任务。这让 React 能够快速响应用户的高优先级交互。

第二，渲染进度的处理策略。当高优先级任务插队时，React 会调用 `prepareFreshStack` 丢弃低优先级任务已完成的部分工作，从头开始渲染。这看起来有些浪费，但实际上是必要的——高优先级更新可能修改了状态，导致之前计算的 Fiber 树中间状态失效。重新开始虽然会重复一些计算，但能保证最终渲染结果的正确性。

第三，最终一致性保证。被打断的低优先级任务并不会丢失，而是会在高优先级任务完成后，通过再次调用 `ensureRootIsScheduled` 被重新调度。这保证了所有的更新最终都会被应用，只是执行顺序会根据优先级动态调整。

这种设计让 React 在保证渲染正确性的前提下，实现了对用户交互的快速响应。用户的点击、输入等高频交互不会被后台的数据处理或列表渲染阻塞，这正是并发模式的核心价值所在。

## 饥饿问题的解决

优先级调度虽然能让高优先级任务快速响应，但也带来一个新问题：如果用户不停地触发高优先级交互，低优先级任务会不会永远得不到执行？这就是经典的"饥饿问题"。React 通过任务过期机制来解决这个问题——每个任务都有一个过期时间，超时后会被强制提升为同步任务执行。

任务的过期时间根据 Lane 的类型计算，不同优先级有不同的过期阈值：

```ts
function computeExpirationTime(lane: Lane, currentTime: number) {
  switch (lane) {
    case SyncLane:
    case InputContinuousHydrationLane:
    case InputContinuousLane:
      return currentTime + 250; // 250ms
    case DefaultHydrationLane:
    case DefaultLane:
    case TransitionHydrationLane:
    case TransitionLane1:
      // ... 其他 16 个 TransitionLanes
      return currentTime + 5000; // 5 秒
    case RetryLane1:
    // ... 其他 RetryLanes
    case SelectiveHydrationLane:
    case IdleHydrationLane:
    case IdleLane:
    case OffscreenLane:
      return NoTimestamp; // 永不过期
    default:
      return NoTimestamp;
  }
}
```

可以看到，用户交互相关的 Lane（如 InputContinuous）只能等待 250ms，过渡动画相关的 TransitionLanes 最多等待 5 秒，而空闲任务和离屏渲染则永不过期。这个设计确保了用户能感知到的更新一定会在合理时间内完成。

每次调度前，React 都会通过 `markStarvedLanesAsExpired` 检查所有待处理的 lanes：

```ts
function markStarvedLanesAsExpired(root: FiberRoot, currentTime: number) {
  const pendingLanes = root.pendingLanes;
  const expirationTimes = root.expirationTimes;

  let lanes = pendingLanes;
  while (lanes > 0) {
    const index = pickArbitraryLaneIndex(lanes);
    const lane = 1 << index;
    const expirationTime = expirationTimes[index];

    if (expirationTime === NoTimestamp) {
      // 首次调度，计算并记录过期时间
      expirationTimes[index] = computeExpirationTime(lane, currentTime);
    } else if (expirationTime <= currentTime) {
      // 已经过期，标记到 expiredLanes
      root.expiredLanes |= lane;
    }

    lanes &= ~lane;
  }
}
```

一旦某个 Lane 被标记为过期，`performConcurrentWorkOnRoot` 就会改变执行策略：

```ts
function performConcurrentWorkOnRoot(root, didTimeout) {
  const lanes = getNextLanes(root, ...);

  // 三个条件决定是否使用时间切片
  const shouldTimeSlice =
    !includesBlockingLane(root, lanes) &&  // 不包含阻塞性 lane
    !includesExpiredLane(root, lanes) &&   // 不包含过期 lane
    !didTimeout;                           // Scheduler 未超时

  const exitStatus = shouldTimeSlice
    ? renderRootConcurrent(root, lanes)  // 可中断渲染
    : renderRootSync(root, lanes);       // 同步渲染，强制完成
}
```

整个过期检测和强制执行的流程可以用下图表示：

![20260102204501](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260102204501.png)

这套机制巧妙地平衡了响应性和公平性。在正常情况下（绿色路径），任务按优先级执行，可以被打断和重新调度。但一旦任务等待时间超过阈值（红色路径），就会被标记为过期并强制同步执行，保证最终一定会完成。

值得注意的是，IdleLane 和 OffscreenLane 返回 `NoTimestamp` 意味着永不过期。这是合理的设计选择——这些 lanes 用于非关键的后台任务（如预加载、离屏内容），可以在系统真正空闲时才执行，不需要强制完成的保证。

## 总结

时间切片和可中断渲染是 React 从同步阻塞走向并发非阻塞的关键转折点。理解这套机制，就理解了 React 为什么能在处理复杂渲染任务的同时保持用户界面的流畅响应。

这一切的基础是 Scheduler 的双队列设计。taskQueue 和 timerQueue 分别管理立即任务和延迟任务，通过 `advanceTimers` 动态转移，用最小堆保证 O(1) 的优先级查询。当我们调用 `scheduleCallback` 时，Scheduler 会根据优先级计算过期时间（250ms 到 5 秒不等），决定任务的初始队列，然后通过 MessageChannel 或 setTimeout 启动调度循环。

MessageChannel 的选择并非偶然。相比 setTimeout 的 4ms 最小延迟和嵌套限制，MessageChannel 能以最快速度触发宏任务，且没有性能衰减。`performWorkUntilDeadline` 在每个时间片开始时记录 startTime，`workLoop` 循环执行任务，每个任务完成后检查 `shouldYieldToHost`——这个函数实现了四层渐进式判断：5ms 基础切片、50ms 离散输入窗口、300ms 连续输入容忍度，以及超过 300ms 的强制让出。通过浏览器原生的 `isInputPending` API，React 甚至能在不阻塞的前提下提前感知用户输入。

任务的中断和恢复依赖 continuationCallback 机制。如果 `performConcurrentWorkOnRoot` 检测到 `shouldYield()` 返回 true，会直接退出 `workLoopConcurrent`，并返回自身的绑定函数。Scheduler 的 `workLoop` 收到这个返回值后，会将其保存为 `currentTask.callback`，下次时间片自动继续执行。配合 Reconciler 侧的 `workInProgress` 全局变量，React 就能准确地从上次中断的 Fiber 节点继续工作。

Reconciler 和 Scheduler 的分工很明确：Reconciler 负责优先级决策和任务创建，Scheduler 负责任务调度和时间控制。`ensureRootIsScheduled` 是两者的桥梁，它会评估所有 pending lanes，选出最高优先级，与当前执行的任务比较，决定是复用、取消还是新建。当高优先级任务插队时，旧任务被 `cancelCallback` 移除，新任务立即调度。虽然之前的渲染进度会被丢弃（`prepareFreshStack`），但这保证了状态的一致性。

为了防止低优先级任务永远得不到执行，React 引入了过期机制。每个 lane 在首次调度时会记录过期时间，`markStarvedLanesAsExpired` 在每次调度前检查，一旦发现过期就标记到 `expiredLanes`。此时 `performConcurrentWorkOnRoot` 会放弃时间切片，改用 `renderRootSync` 同步完成，强制保证任务最终执行。

回顾 React 的演进历程：React 15 及之前使用 Stack Reconciler，递归遍历虚拟 DOM，一旦开始就无法中断，大型应用容易掉帧。React 16 引入 Fiber 架构，将递归改为链表遍历，每处理一个节点都可以暂停。render 阶段可中断、可恢复、可重来，commit 阶段则必须同步完成以保证 UI 一致性。React 18 进一步完善了并发特性，将其作为默认行为。从 `useState` 的异步更新，到 `startTransition` 的低优先级标记，再到 Suspense 的异步数据加载，这些高级特性都建立在时间切片和可中断渲染的基础之上。

这就是为什么 React 能在渲染万级列表的同时，依然能瞬间响应你的每一次点击。时间切片让任务可以被拆分，优先级调度让重要的先执行，过期机制让所有任务最终都能完成。这三者结合，构成了现代 React 并发渲染的核心。


## 学习导航

- 上一篇：[15. fiber——回溯阶段（completeWork）](15-fiber-回溯阶段completeWork.md)
- 下一篇：[17. useEffect 源码解析](../05-Hooks与并发/17-useEffect-源码解析.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
