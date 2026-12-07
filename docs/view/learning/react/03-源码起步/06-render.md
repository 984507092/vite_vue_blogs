---
title: "render"
description: "React 源码系列第 6 篇：render。保留来源正文，主要对应 React 18 内部实现。"
stage: "03-源码起步"
source: "D:/个人资料-lsa/React 源码/6. render.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# render

<MechanismDiagram id="react-fiber-begin-complete-traversal" title="Fiber：向下begin，回溯complete" />

**读图：** 左侧从当前工作单元进入 beginWork，可能创建或复用子 Fiber，也可能提前 bailout；若有子工作则继续向下，没有子工作才进入 complete。右侧的 completeWork 准备宿主节点或更新信息并向上汇总标记，随后先找兄弟，再沿 return 回溯父节点。这个过程属于 render，挂载时可能创建脱离文档的 DOM 对象，但并不据此提交可见页面。可中断渲染的未提交结果仍可能被放弃或重做。

> **来源说明**：本页整理自用户提供的本地资料「6. render.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

要使用 React 渲染 UI，首先需要执行以下两个步骤：

1. 使用 `ReactDOM.createRoot()` 创建一个根节点（Root）。
2. 调用 `root.render(ui)` 渲染 React 组件。

示例代码如下：

```jsx
import * as React from "react";
import * as ReactDOM from "react-dom/client";

import reportWebVitals from "./reportWebVitals";
import App from "./App";

const root = ReactDOM.createRoot(document.getElementById("root"), {
  unstable_concurrentUpdatesByDefault: true,
});

root.render(<App />);

reportWebVitals();
```

在 React 中，Root 节点是 ReactDOM 树的核心组成部分。每个 Root 节点提供两个主要方法：

- `render(ui)`：用于初次渲染或更新 UI。

- `unmount()`：将当前 Root 节点从 ReactDOM 树中卸载。

当调用 `render()` 时，ReactDOM 首先会进行必要的参数检查和错误处理，随后将控制权交给 React 协调器（react-reconciler）来完成虚拟 DOM 与真实 DOM 的对比与更新过程（也称为协调过程）。

当调用 `unmount()` 时，ReactDOM 会执行以下操作：

1. 验证并检查节点状态。

2. 清理对应的组件树和关联的资源。

3. 更新内部状态，并取消将其标记为根节点。

这两个方法共同维护了 React 应用的生命周期管理，是 ReactDOM 操作 DOM 的核心入口。

## 理解 render 函数

在 React 内部实现中，我们可以将 render 函数分为两个阶段：

1. 渲染阶段

2. 提交阶段

其中渲染阶段可以分为 beginWork 和 completeWork 两个阶段，而提交阶段对应着 commitWork。

### 渲染阶段

`beginWork` 是 Fiber 树构建的起点，React 会自上而下遍历组件树，主要完成三件事：

1. 比较新旧 Fiber（Reconciliation）：通过 diff 找出差异，并记录需要的 DOM 操作（插入、更新、删除）。

2. 创建或更新 Fiber 节点：根据组件类型执行渲染逻辑——函数组件直接调用函数，类组件执行 `render`，原生节点则处理元素信息。

3. 生成子 Fiber：为子元素创建对应的 Fiber，并挂接到当前树上，继续向下遍历。

`beginWork` 就是自顶向下的分析阶段，核心任务是找出变化、生成新的 Fiber，并为下一步的收尾阶段（completeWork）准备好子节点。

### 提交阶段

`commitWork` 是 Fiber 更新流程的最后一步，主要完成以下工作：

1. 更新 DOM：执行插入、更新或删除操作，使页面与最新的 React 状态保持一致。

2. 触发生命周期与副作用：类组件中调用 `componentDidMount`、`componentDidUpdate` 等方法，函数组件中执行通过 `useEffect` 注册的副作用逻辑。

3. 完成收尾：清理已卸载组件的副作用（如 `useEffect` 的清理函数），并确保 Fiber 树与真实 DOM 树保持同步。

总的来说 `commitWork` 负责把 Fiber 的变更真正提交到 DOM，同时处理组件的生命周期和副作用收尾工作。

## render()

render 是一个方法，它是 ReactDOMRoot 的原型方法，它的主要代码如下所示:

```ts
ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render =
  function (children: ReactNodeList): void {
    debugger;
    const root = this._internalRoot;
    if (root === null) {
      throw new Error("Cannot update an unmounted root.");
    }
    updateContainer(children, root, null, null);
  };
```

在这个方法中，`_internalRoot` 被提取出来并传递给 `updateContainer`，由它负责后续的更新调度与渲染。

## updateContainer

`updateContainer` 是 React 代码库中被多处调用的核心函数。你可能会疑惑，它为什么叫 `update`（更新），而不是 `render`（渲染）或 `mount`（挂载）？这是因为在 React 的设计中，组件树始终被视为一次“更新”过程。`React` 会自动识别哪些部分是首次挂载，哪些是已有节点的更新，并在每次调用时执行对应的逻辑。

它的代码如下：

```ts
// src/react/packages/react-reconciler/src/ReactFiberReconciler.old.js
export function updateContainer(
  element: ReactNodeList,
  container: OpaqueRoot,
  parentComponent: ?React$Component<any, any>,
  callback: ?Function
): Lane {
  // 获取当前的rootFiber对象
  const current = container.current;

  // 获取程序运行到目前为止的时间，用于进行优先级排序
  const eventTime = requestEventTime();
  // 同步直接返回 `SyncLane` = 1。以后开启并发和异步等返回的值就不一样了，目前只有同步这个模式
  const lane = requestUpdateLane(current);

  if (enableSchedulingProfiler) {
    // 在Performance接口中标记--schedule-render-{当前lane}用于性能分析
    markRenderScheduled(lane);
  }

  // 获取当前节点和子节点的上下文
  const context = getContextForSubtree(parentComponent);

  if (container.context === null) {
    container.context = context;
  } else {
    container.pendingContext = context;
  }

  // 创建一个 update 对象
  const update = createUpdate(eventTime, lane);

  // 记录update的载荷信息
  update.payload = { element };

  // 如果有回调信息，保存
  callback = callback === undefined ? null : callback;
  if (callback !== null) {
    update.callback = callback;
  }
  // 将新建的update入队
  const root = enqueueUpdate(current, update, lane);

  if (root !== null) {
    scheduleUpdateOnFiber(root, current, lane, eventTime);

    entangleTransitions(root, current, lane);
  }
  return lane;
}
```

`updateContainer` 是 React 在首次挂载和后续更新时都会调用的核心函数。通过 `root.render` 进入时，最后两个参数传递为 `null`，因此不会被使用。

需要注意的是，这里的 container 并不是你在 `createRoot` 中传入的 DOM 节点，而是 `root._internalRoot`，即一个 FiberRootNode。

- `container.current` 指向一个 FiberNode，这是应用中当前的 Fiber 树根节点。

- `element` 则是 React 节点树（ReactNodeList），可以理解为组件树的描述。

因此，调用 `updateContainer` 的过程就是：将组件树（element）与 FiberRootNode（container）关联起来，并触发调度逻辑，从而进入 Fiber 的构建与更新流程。

### requestUpdateLane

调用 `requestUpdateLane` 的目的是为当前 `Fiber` 请求一个 车道（Lane），用来确定更新的优先级。同步模式下会直接返回 `SyncLane = 1`。

```js
const lane = requestUpdateLane(current);
```

requestUpdateLane 函数如下代码所示：

```ts
export function requestUpdateLane(fiber: Fiber): Lane {
  const mode = fiber.mode;
  if ((mode & ConcurrentMode) === NoMode) {
    // concurrent 模式
    return (SyncLane: Lane);
  } else if (
    !deferRenderPhaseUpdateToNextBatch &&
    (executionContext & RenderContext) !== NoContext &&
    workInProgressRootRenderLanes !== NoLanes
  ) {

    /
     * 当新的更新任务产生时，workInProgressRootRenderLanes不为空，则表示有任务正在执行
     * 那么则直接返回这个正在执行的任务的lane，那么当前新的任务则会和现有的任务进行一次批量更新
     */
    return pickArbitraryLane(workInProgressRootRenderLanes);
  }

  /
   * 检查当前事件是否为过渡优先级,例如使用了 Suspense 或者 useTransition
   * 每次调用优先级都会降低
   * 过渡优先级共有16位:当所有位都使用完后，则又从第一位开始赋予事件过渡优先级
   */
  const isTransition = requestCurrentTransition() !== NoTransition;
  if (isTransition) {

    if (currentEventTransitionLane === NoLane) {
      currentEventTransitionLane = claimNextTransitionLane();
    }
    console.log('当前优先级',currentEventTransitionLane);
    return currentEventTransitionLane;
  }

  /
   * 返回当前任务优先级
   * updateLane 优先级为 0
   */
  const updateLane: Lane = (getCurrentUpdatePriority(): any);
  if (updateLane !== NoLane) {
    return updateLane;
  }

  /
   * 返回当前事件的优先级
   * 如果没有事件返回,则返回 DefaultEventPriority
   * 如果有,根据事件类型返回优先级
   * eventLane 优先级为16
   */
  const eventLane: Lane = (getCurrentEventPriority(): any);
  return eventLane;
}
```

在没有特殊情况时，函数会返回 eventLane = 16，即 DefaultLane（默认优先级）。

![20240721164801](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721164801.png)

这个函数的核心作用是：根据运行环境、模式和事件，返回合适的优先级车道（Lane）。优先级的选择会受到多种因素影响，包括是否在并发模式、是否已有任务在执行、是否是过渡更新，以及当前事件的优先级。

其中，过渡优先级（`Transition Lanes`）用于处理一些非紧急任务，例如 `Suspense` 或 `useTransition` 触发的更新。这类任务不会立刻影响用户体验，因此可以延后到浏览器空闲时再执行。

React 为过渡更新提供了 16 个 lane（用 16 位二进制表示）。每次调用时，React 会分配一个尚未使用的 lane 作为当前任务的优先级；当 16 个 lane 全部用完后，会从头开始循环分配。这意味着随着调用次数增加，任务的优先级会逐步下降，直到重新进入循环。

### createUpdate

接下来代码会调用 `createUpdate` 来生成一个 `update` 对象：

```js
const update = createUpdate(eventTime, lane);
update.payload = { element };
```

![20240721165858](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721165858.png)

在 `React` 中，`update` 对象 表示一次更新操作，它包含：

1. `eventTime`：触发更新的时间；

2. `lane`：更新的优先级；

3. `payload`：更新内容（例如要渲染的元素或状态变更）。

所有的 `update` 会被加入到组件的 更新队列 中，`React` 会依次遍历队列并应用这些更新，从而计算出新的组件状态。

如下代码所示：

```js
function createUpdate(eventTime, lane) {
  return {
    eventTime,
    lane,
    payload: null,
  };
}

const update = createUpdate(Date.now(), someLane);
update.payload = { element: <div>Moment</div> };
```

这里 `update.payload` 被赋值为 `{ element: <div>Moment</div> }`，表示这次更新将把组件渲染内容替换为 `<div>Moment</div>`。

### enqueueUpdate

在创建完 `update` 对象之后，下一步就是将它加入更新队列：

```js
const root = enqueueUpdate(current, update, lane);
```

这里调用的 `enqueueUpdate` 会把新建的 `update` 绑定到对应的 Fiber 节点，并插入到该 Fiber 的更新队列中，随后返回当前应用对应的 `root`，为后续的调度流程（`scheduleUpdateOnFiber`）做准备。

```js
export function enqueueUpdate<State>(
  fiber: Fiber,
  update: Update<State>,
  lane: Lane
): FiberRoot | null {
  const updateQueue = fiber.updateQueue;
  if (updateQueue === null) {
    // fiber 被卸载时
    return null;
  }

  // 返回一个对象 {interleaved:null, lanes:0, pending:null}
  const sharedQueue: SharedQueue<State> = (updateQueue: any).shared;

  // pending 永远指向最后一个更新
  if (isUnsafeClassRenderPhaseUpdate(fiber)) {
    const pending = sharedQueue.pending;
    if (pending === null) {
      // 第一次更新创建一个循环单链表
      update.next = update;
    } else {
      // 如果更新队列不为空,取出第一个更新
      update.next = pending.next;
      pending.next = update;
    }
    sharedQueue.pending = update;
    return unsafe_markUpdateLaneFromFiberToRoot(fiber, lane);
  } else {
    return enqueueConcurrentClassUpdate(fiber, sharedQueue, update, lane);
  }
}
```

在 `enqueueUpdate` 函数中，第一步会从传入的 `fiber` 上获取 `updateQueue`。

- 如果 `updateQueue` 为 `null`，说明该 Fiber 已经被卸载，不再接收更新，此时函数直接返回 `null`。

- 否则，继续处理，将新的 `update` 加入到 Fiber 的共享队列（`sharedQueue`）中，等待后续调度。

![20240721171703](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721171703.png)

此时 `updateQueue` 内部的大部分属性仍是空值。接下来会从中获取共享队列 `sharedQueue`：

```js
const sharedQueue: SharedQueue<State> = (updateQueue: any).shared;
```

`sharedQueue` 是 `updateQueue` 的共享部分，它包含三个核心属性：

- pending：指向最新一次的更新，形成一个循环单链表；

- interleaved：用于并发模式下的中间队列；

- lanes：记录与更新关联的优先级。

此时代码进入最后阶段：

```js
if (isUnsafeClassRenderPhaseUpdate(fiber)) {
  const pending = sharedQueue.pending;
  if (pending === null) {
    // 第一次更新创建一个循环单链表
    update.next = update;
  } else {
    // 如果更新队列不为空,取出第一个更新
    update.next = pending.next;
    pending.next = update;
  }
  sharedQueue.pending = update;
  return unsafe_markUpdateLaneFromFiberToRoot(fiber, lane);
} else {
  return enqueueConcurrentClassUpdate(fiber, sharedQueue, update, lane);
}
```

流程可以概括为：

1. 不安全渲染阶段检查：如果 Fiber 处于不安全的类渲染阶段，则进入该分支。

2. 队列指针：`sharedQueue.pending` 永远指向最后一个更新。

3. 首次更新：若 `pending` 为空，说明这是第一个更新，此时创建一个循环单链表，使 `update.next = update`。

4. 后续更新：若 `pending` 不为空，将新更新插入到队列首节点之后，并保持循环链表结构。

5. 更新指针：将 `sharedQueue.pending` 指向新加入的更新。

6. 返回根 Fiber：调用 `unsafe_markUpdateLaneFromFiberToRoot`，标记从当前 Fiber 到根 Fiber 的更新路径。

示例：

- 第一次更新：`pending = update1`，且 `update1.next → update1`，形成单节点循环链表。

- 第二次更新：`pending = update2`，链表结构为 `update2.next → update1`，`update1.next → update2`，形成双节点循环链表。

![20240721173746](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721173746.png)

#### enqueueConcurrentClassUpdate

接下来我们进入到 enqueueConcurrentClassUpdate 函数的逻辑当中，它用于将类组件的更新加入到 `并发更新队列` 中。

```js
export function enqueueConcurrentClassUpdate<State>(
  fiber: Fiber,
  queue: ClassQueue<State>,
  update: ClassUpdate<State>,
  lane: Lane
) {
  const interleaved = queue.interleaved;
  if (interleaved === null) {
    update.next = update;

    pushConcurrentUpdateQueue(queue);
  } else {
    update.next = interleaved.next;
    interleaved.next = update;
  }
  queue.interleaved = update;
  return markUpdateLaneFromFiberToRoot(fiber, lane);
}
```

`interleaved` 指向当前队列中的并发更新链表。如果它为 `null`，说明这是第一个更新：

1. 将 `update.next` 指向自身，构建一个循环链表。

2. 调用 `pushConcurrentUpdateQueue(queue)`，把该队列加入全局并发更新队列，等到本次渲染结束时统一处理。

如果 `interleaved` 不为 `null`，说明队列中已经有更新：

1. 将新更新的 `next` 指向队列的第一个更新。

2. 再把当前更新的 `next` 指向新更新，使其正确插入链表。

![20250909214854](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250909214854.png)

最后，将 `queue.interleaved` 更新为新加入的节点，使其成为链表中的最新更新。

![20240721180109](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721180109.png)

你看，全都是一模一样的，那么为什么有了 update，还要 queue 呢？

## 为什么有了 update，还要 queue 呢

在 React 的更新机制中，update 和 queue 都是管理组件状态更新的核心概念，但它们的职责不同：

1. `update`：每次调用 `setState` 或 `forceUpdate` 时，React 都会生成一个新的 `update` 对象，记录这次更新的内容（如新的状态值或更新函数）、优先级（lane）和时间戳等信息。可以把它理解为一张描述「这次要做什么更新」的任务单。

2. `queue`：是组件对应 Fiber 节点上的状态更新队列，用于存放多个 `update`。在类组件中，它通常以链表的形式组织，确保更新按顺序执行，并能在合适的时机批量处理，从而提升性能。

之所以需要 `queue`，是因为它能保证多个 `update` 按顺序执行，避免状态错乱；还能将多次更新合并在一次渲染中完成，减少重复渲染、提升性能；同时在并发模式下，它还能追踪不同优先级的更新，确保高优先级任务不会被低优先级阻塞。

假设我们有一个计数器组件，在按钮点击事件中，我们会多次更新状态，但是我们希望这些状态更新能够批量处理，只触发一次重新渲染。

```jsx
import React, { useState, useEffect } from "react";

const Counter = () => {
  const [count, setCount] = useState(0);

  const handleClick = () => {
    // 多次调用 setCount 更新状态
    setCount((prevCount) => {
      console.log("Update 1:", prevCount + 1);
      return prevCount + 1;
    });
    setCount((prevCount) => {
      console.log("Update 2:", prevCount + 1);
      return prevCount + 1;
    });
    setCount((prevCount) => {
      console.log("Update 3:", prevCount + 1);
      return prevCount + 1;
    });
  };

  useEffect(() => {
    console.log("Effect:", count);
  }, [count]);

  return (
    <div>
      <p>Count: {count}</p>
      <button onClick={handleClick}>Increment</button>
    </div>
  );
};

export default Counter;
```

最终结果如下图所示：

![20240721181607](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721181607.png)

这就是我们常说的批处理：当多次状态更新发生在同一个事件循环中，React 会把它们合并成一次更新，从而减少渲染次数、提升性能。在上面的示例中，我们连续调用了三次 `setCount`，每次都让 `count + 1`。由于这些调用都发生在同一个事件处理函数中，React 会将它们合并，最终只触发一次渲染，`count` 从 `0` 直接变为 `3`，因此 `useEffect` 也只执行了一次。

接下来，代码回到 `enqueueConcurrentClassUpdate` 中。它会调用 `markUpdateLaneFromFiberToRoot(fiber, lane)`，将当前 Fiber 节点到根节点的更新优先级全部标记一遍，并返回根节点。这保证了整个更新路径上的节点都有正确的优先级，从而能在合适的时机被处理。

然后又回到 `enqueueUpdate`，它最终返回 `enqueueConcurrentClassUpdate` 的结果，把更新任务添加到类组件的并发更新队列中，并返回包含该更新的 Fiber 树根节点。

在随后的代码里：

```js
if (root !== null) {
  scheduleUpdateOnFiber(root, current, lane, eventTime);
  // 如果 fiberRoot 存在，则纠缠车道队列
  entangleTransitions(root, current, lane);
}
```

React 会进入调度（schedule）阶段，这部分内容我们会在后续再深入讲解。

到了这里，我们总结一下 `updateContainer` 的职责就是：

1. 获取当前的 `rootFiber` 和事件时间；

2. 创建一个新的 `update` 对象，并把新的 React 元素树挂载到其中；

3. 将该 `update` 入队到 Fiber 节点的更新队列；

4. 返回根节点并触发调度，确保更新在正确的时机执行。

## 总结

`ReactDOMRoot.prototype.render` 是 React 18 及以上版本中最核心的方法之一，用于将 React 元素渲染到 DOM 中。它通常由 `createRoot` 创建的根节点调用，用来启动或更新应用。

在内部，它会调用 `updateContainer` 来完成关键工作：

1. 获取当前 `rootFiber`：从 `root._internalRoot.current` 取到当前 Fiber 树的根（HostRoot Fiber），它代表这棵应用树的“现在”状态，是本次更新的起点。

2. 通过 `requestUpdateLane` 确定更新优先级：根据运行模式（同步/并发）、是否处于渲染中、是否为过渡更新以及当前事件优先级，挑选一个 Lane（如 `SyncLane`、`DefaultLane` 或 `Transition Lane`）来决定这次更新的紧急程度与调度顺序。

3. 获取节点和子树的上下文：通过 `getContextForSubtree(parentComponent)` 计算这次渲染应继承/提供的 Context（包括现代 Context 与遗留 Context），确保子树在后续渲染中能拿到正确的主题、路由、语言等共享值。

4. 创建并配置新的 `update` 对象：用 `createUpdate(eventTime, lane)` 生成一次更新记录，并把本次要渲染的 React 元素树挂到 `update.payload = { element }`，同时保留时间戳与优先级信息以便后续调度与合并。

5. 将该 `update` 入队，加入 Fiber 更新队列：通过 `enqueueUpdate(current, update, lane)` 把更新接到根 Fiber 的共享更新队列（如 `pending`/`interleaved` 环形链表），并向上标记到根，保证这次更新不会丢失且能被正确追踪。

6. 调用 `scheduleUpdateOnFiber` 触发调度：在根上登记待处理的 lanes 并安排一次渲染任务，随后进入 Fiber 的工作循环（`beginWork → completeWork → commit`），在合适的时机以对应优先级执行本次更新。

简而言之，`render` 的职责是：把新的 React 元素树转换成更新任务，并交给调度器执行。它既是 React 渲染的入口，也是协调 Fiber 更新的关键一步。

![20240721224528](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240721224528.png)


## 学习导航

- 上一篇：[5. createRoot](05-createRoot.md)
- 下一篇：[7. React 任务队列-最小堆](../04-调度与协调/07-React-任务队列-最小堆.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
