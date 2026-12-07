---
title: "fiber——探寻阶段（beginwork）"
description: "React 源码系列第 14 篇：fiber——探寻阶段（beginwork）。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/14. fiber——探寻阶段（beginwork）.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# fiber——探寻阶段（beginwork）

<MechanismDiagram id="react-fiber-begin-complete-traversal" title="Fiber：向下begin，回溯complete" />

**读图：** 左侧从当前工作单元进入 beginWork，可能创建或复用子 Fiber，也可能提前 bailout；若有子工作则继续向下，没有子工作才进入 complete。右侧的 completeWork 准备宿主节点或更新信息并向上汇总标记，随后先找兄弟，再沿 return 回溯父节点。这个过程属于 render，挂载时可能创建脱离文档的 DOM 对象，但并不据此提交可见页面。可中断渲染的未提交结果仍可能被放弃或重做。

> **来源说明**：本页整理自用户提供的本地资料「14. fiber——探寻阶段（beginwork）.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在前面的章节里你已经看到：Scheduler 负责何时执行，让更新能被打断与续跑，虚拟 DOM 帮我们用声明式的方式描述 UI，并通过 diff 尽量减少真实 DOM 操作。

但要让可中断、可恢复、分片执行的渲染真正落地，React 需要一套能把渲染过程拆成一个个最小可执行单元、并且能随时保存、恢复进度的执行模型——这就是 Fiber 架构 诞生的原因。

Fiber 就是把一次渲染拆成很多小任务（工作单元 Work Unit），让调度器可以在合适的时机暂停、继续或丢弃它们，从而在保证响应性的同时完成 UI 更新。

## 什么是 Fiber

在 `React` 中，`ReactElement`、`Fiber` 和 `DOM` 是渲染流程的三大核心概念。

`ReactElement` 是 `React` 中用来描述用户界面的最基本对象，由 `JSX` 或 `React.createElement` 创建，本质上是一个普通的 JavaScript 对象，常被称为“虚拟 DOM 元素”。它不会直接对应到浏览器的 DOM，而是作为渲染过程的输入；并且一旦创建就是不可变的，这使得 React 能够通过 Diff 算法高效比较前后两次渲染的差异。

Fiber 是 React 16 引入的核心数据结构，用于记录组件更新、管理渲染任务和执行调度，每个 Fiber 节点对应一个组件或 DOM 元素。它由 ReactElement 创建，多个 Fiber 节点组成 Fiber 树，作为 DOM 树的数据模型；Fiber 树的任何改动最终都会映射到 DOM，从而触发真实的页面更新。

DOM 会把文档解析成由节点和对象组成的结构集合，也就是常说的 DOM 树。JavaScript 可以访问和修改这些 DOM 对象，从而驱动页面内容的变化并触发 UI 渲染。

它们之间的工作流程大概如下图所示：

![20250927154811](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250927154811.png)

## Fiber 结构图

无论是之前的 stack reconcile 架构还是现在的 fiber reconcile 架构，从应用的生命周期视角来看，react 应用都会依次经历两个阶段：

1. mount 阶段

2. update 阶段

而无论是 mount 阶段还是 update 阶段，一个界面更新流程又都可以划为 render 阶段和 commit 阶段，这一过程已广为人知。

接下来，让我们编写一个简答的 React 程序，看看最终形成的 fiber 结构是如何的：

```jsx
function App() {
  return (
    <div className="App">
      <header>Moment</header>
      <p>7</p>
    </div>
  );
}
```

这段代码在内部会编译成如下图结构所示：

![20240907140440](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240907140440.png)

而这输出的结构正是来自己 root 中：

```js
import * as React from "react";
import * as ReactDOM from "react-dom/client";

import App from "./App";

const root = ReactDOM.createRoot(document.getElementById("root"));

console.log(root);

root.render(<App />);
```

从上面的截图来看，我们可以看出，React 应用的根组件一旦挂载后，一条完整的 fiber 链表就隐藏在 root 这个头指针里面。完整的 fiber 链表如下：

![20240907141842](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240907141842.png)

在上图中，有两个特殊的节点我们要知道的，如果不懂可以看到之前的文章。

## Fiber 树构建

在 `renderRootSync` 中，Fiber 树构造 (`workLoopSync`) 开始之前，会先通过 `prepareFreshStack` 刷新栈帧（即 Fiber 构造的基础准备）。在这个过程中会创建 `HostRootFiber.alternate`，并重置 `workInProgress`、`workInProgressRoot` 等全局变量。

下面是 `renderRootSync` 的核心源码实现：

```js
function renderRootSync(root: FiberRoot, lanes: Lanes) {
  const prevExecutionContext = executionContext;
  executionContext |= RenderContext;
  const prevDispatcher = pushDispatcher();

  // 如果fiberRoot变动, 或者update.lane变动, 都会刷新栈帧, 丢弃上一次渲染进度
  if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) {
    workInProgressTransitions = getTransitionsForLanes(root, lanes);
    prepareFreshStack(root, lanes);
  }

  do {
    try {
      // 以同步的方式开始构建 fiber 树
      workLoopSync();
      break;
    } catch (thrownValue) {
      handleError(root, thrownValue);
    }
  } while (true);

  resetContextDependencies();
  executionContext = prevExecutionContext;
  popDispatcher(prevDispatcher);

  if (workInProgress !== null) {
    throw new Error(
      "Cannot commit an incomplete root. This error is likely caused by a bug in React."
    );
  }

  workInProgressRoot = null;
  workInProgressRootRenderLanes = NoLanes;

  return workInProgressRootExitStatus;
}
```

在同步模式下，React 会一口气完成整个 Fiber 树的构造与渲染，不允许被中断。它首先通过 `prepareFreshStack` 建立 `HostRootFiber.alternate`（双缓存 wip 树）并重置全局状态，然后调用 `workLoopSync` 深度优先地构建 Fiber 节点直到整棵树完成。如果退出时 `workInProgress` 仍不为空会直接抛错，因为同步渲染必须一次性完成。这种方式保证了渲染的确定性，但可能会长时间占用主线程，影响交互响应。

在渲染开始前，如果当前渲染根节点或优先级发生变化，React 会刷新栈帧。首先为本次渲染获取对应的更新上下文，然后创建新的 `workInProgress` 树（即 `HostRootFiber.alternate`），并将全局状态重置到一个干净环境。这样可以丢弃上一次未完成的进度，从根节点重新开始构建，确保新的更新完整且一致。函数通过 `executionContext |= RenderContext` 进入渲染上下文，调用 `pushDispatcher()` 设置 dispatcher，然后在 do-while 循环中不断调用 `workLoopSync()` 构建 Fiber 树。异常会被 `handleError()` 捕获并进入错误边界处理。最后通过 `resetContextDependencies()` 重置上下文依赖，恢复执行上下文，清空 `workInProgressRoot` 和 `workInProgressRootRenderLanes`，返回 `workInProgressRootExitStatus`。

同步渲染的完整执行流程如下图所示：

![20260116005115](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116005115.png)

与同步模式相对应的是并发模式，它引入了可中断和恢复的渲染机制，提升页面的流畅度：

```js
function renderRootConcurrent(root: FiberRoot, lanes: Lanes) {
  const prevExecutionContext = executionContext;
  executionContext |= RenderContext;
  const prevDispatcher = pushDispatcher();

  if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) {
    workInProgressTransitions = getTransitionsForLanes(root, lanes);
    resetRenderTimer();
    prepareFreshStack(root, lanes);
  }

  do {
    try {
      workLoopConcurrent();
      break;
    } catch (thrownValue) {
      handleError(root, thrownValue);
    }
  } while (true);

  resetContextDependencies();
  popDispatcher(prevDispatcher);
  executionContext = prevExecutionContext;

  if (workInProgress !== null) {
    return RootInProgress;
  } else {
    workInProgressRoot = null;
    workInProgressRootRenderLanes = NoLanes;
    return workInProgressRootExitStatus;
  }
}
```

并发模式与同步模式类似，但额外调用 `resetRenderTimer` 为时间切片和调度做准备。通过 `workLoopConcurrent` 构建 Fiber 树时，遇到低优先级任务可以 Yield（让出主线程），优先处理用户交互等紧急任务。如果时间片用尽但 Fiber 树尚未构建完成会返回 `RootInProgress`，由调度器稍后恢复。这种方式依赖 Scheduler 调度器来动态分配优先级，使 React 能在复杂更新中保持良好的用户体验。

当 `workInProgressRoot !== root` 或 `workInProgressRootRenderLanes !== lanes` 时，React 会通过 `getTransitionsForLanes` 获取过渡状态，并调用 `resetRenderTimer()` 启动时间切片。接着 `prepareFreshStack()` 创建新的 `workInProgress` 树并重置全局状态，确保渲染过程的干净开始。与同步渲染不同，并发渲染允许渲染任务分片执行，从而避免长时间任务阻塞 UI 响应。如果 `workInProgress` 不为 `null` 表示渲染未完成，返回 `RootInProgress` 稍后由调度器继续；如果渲染已完成则清理状态并返回结果。

并发渲染的完整执行流程如下图所示：

![20260116005150](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116005150.png)

### workLoopSync

`workLoopSync` 和 `workLoopConcurrent` 基本相同，主要的区别在于并发模式中添加了一个 `停顿机制`，允许渲染任务在执行过程中 `中断`，实现时间切片。这使得 `React` 可以在执行长时间渲染任务时，适时 `让出主线程`，优先处理高优先级任务（如用户交互）。

```js
function workLoopSync() {
  while (workInProgress !== null) {
    performUnitOfWork(workInProgress);
  }
}

/*
 * 如果有下一个要构建的 fiber 且时间片未过期，继续执行渲染
 */
function workLoopConcurrent() {
  while (workInProgress !== null && !shouldYield()) {
    performUnitOfWork(workInProgress);
  }
}
```

在 同步模式 中，`workLoopSync` 会阻塞主线程直到全部工作完成。而在 并发模式 中，`workLoopConcurrent` 会在每个单位工作执行后，检查是否需要让出控制权。如果当前时间片已用完，渲染会暂停，待调度器重新安排。这样可以避免渲染任务长时间占用主线程，提升用户交互的响应性。

`performUnitOfWork` 函数的主要任务是执行一个 Fiber 节点的工作。它调用 `beginWork` 开始对当前节点的处理，然后判断该节点是否有子节点。如果有子节点，`next` 将指向下一个需要处理的节点，渲染继续向下进行。如果没有子节点，表示该节点的工作已完成，调用 `completeUnitOfWork` 来清理当前节点。

下面是 `performUnitOfWork` 的核心源码实现：

```js
function performUnitOfWork(unitOfWork: Fiber): void {
  const current = unitOfWork.alternate;

  let next = beginWork(current, unitOfWork, subtreeRenderLanes);

  unitOfWork.memoizedProps = unitOfWork.pendingProps;
  if (next === null) {
    completeUnitOfWork(unitOfWork);
  } else {
    workInProgress = next;
  }

  ReactCurrentOwner.current = null;
}
```

通过源码可以看出，Fiber 树的构造是一种深度优先遍历。每个节点都会经历两个阶段：探寻阶段（beginWork）处理当前节点的工作并向下遍历子节点，回溯阶段（completeWork）在没有子节点时回溯并完成当前节点的工作然后继续往上返回。这两个阶段共同完成了每个 Fiber 节点的创建，最终构成了整个 Fiber 树。

`performUnitOfWork` 的执行流程如下图所示：

### 探寻阶段 beginWork

在 `beginWork` 函数中，针对不同类型的 Fiber 会有不同的处理方式。每个 case 代表一个特定的 Fiber 类型，而对应的 `updateXXX` 函数则是最终的处理逻辑，用于处理该类型 Fiber 的更新。

`beginWork` 函数的核心职责包括判断节点是否需要更新（通过 props、context、lanes 等条件），如果不需要更新则通过 bailout 机制跳过渲染，如果需要更新则根据 Fiber 类型调用对应的 `updateXXX` 或 `mountXXX` 函数，并处理子节点的 reconciliation 构建新的 Fiber 树。

`beginWork` 的核心判断流程如下图所示：

![20260116004721](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116004721.png)

下面是 `beginWork` 的核心源码实现：

```ts
function beginWork(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes
): Fiber | null {
  if (current !== null) {
    const oldProps = current.memoizedProps;
    const newProps = workInProgress.pendingProps;
    if (oldProps !== newProps || hasLegacyContextChanged()) {
      // 当前渲染优先级renderLanes不包括fiber.lanes, 表明当前fiber节点无需更新
      didReceiveUpdate = true;
    } else {
      const hasScheduledUpdateOrContext = checkScheduledUpdateOrContext(
        current,
        renderLanes
      );
      if (
        !hasScheduledUpdateOrContext &&
        (workInProgress.flags & DidCapture) === NoFlags
      ) {
        didReceiveUpdate = false;
        return attemptEarlyBailoutIfNoScheduledUpdate(
          current,
          workInProgress,
          renderLanes
        );
      }
      if ((current.flags & ForceUpdateForLegacySuspense) !== NoFlags) {
        didReceiveUpdate = true;
      } else {
        didReceiveUpdate = false;
      }
    }
  } else {
    didReceiveUpdate = false;
  }

  // 清空过期时间
  workInProgress.lanes = NoLanes;
  switch (workInProgress.tag) {
    // 函数组件在第一次被渲染时使用
    case IndeterminateComponent: {
      return mountIndeterminateComponent(
        current,
        workInProgress,
        workInProgress.type,
        renderLanes
      );
    }
    case LazyComponent: {
      const elementType = workInProgress.elementType;
      return mountLazyComponent(
        current,
        workInProgress,
        elementType,
        renderLanes
      );
    }
    case FunctionComponent: {
      const Component = workInProgress.type;
      const unresolvedProps = workInProgress.pendingProps;
      const resolvedProps =
        workInProgress.elementType === Component
          ? unresolvedProps
          : resolveDefaultProps(Component, unresolvedProps);
      return updateFunctionComponent(
        current,
        workInProgress,
        Component,
        resolvedProps,
        renderLanes
      );
    }
    case ClassComponent: {
      const Component = workInProgress.type;
      const unresolvedProps = workInProgress.pendingProps;
      const resolvedProps =
        workInProgress.elementType === Component
          ? unresolvedProps
          : resolveDefaultProps(Component, unresolvedProps);
      return updateClassComponent(
        current,
        workInProgress,
        Component,
        resolvedProps,
        renderLanes
      );
    }
    case HostRoot:
      return updateHostRoot(current, workInProgress, renderLanes);
    case HostComponent:
      return updateHostComponent(current, workInProgress, renderLanes);
    case HostText:
      return updateHostText(current, workInProgress);
    case SuspenseComponent:
      return updateSuspenseComponent(current, workInProgress, renderLanes);
    case HostPortal:
      return updatePortalComponent(current, workInProgress, renderLanes);
    case ForwardRef: {
      const type = workInProgress.type;
      const unresolvedProps = workInProgress.pendingProps;
      const resolvedProps =
        workInProgress.elementType === type
          ? unresolvedProps
          : resolveDefaultProps(type, unresolvedProps);
      return updateForwardRef(
        current,
        workInProgress,
        type,
        resolvedProps,
        renderLanes
      );
    }
    case Fragment:
      return updateFragment(current, workInProgress, renderLanes);
    case Mode:
      return updateMode(current, workInProgress, renderLanes);
    case Profiler:
      return updateProfiler(current, workInProgress, renderLanes);
    case ContextProvider:
      return updateContextProvider(current, workInProgress, renderLanes);
    case ContextConsumer:
      return updateContextConsumer(current, workInProgress, renderLanes);
    case MemoComponent: {
      const type = workInProgress.type;
      const unresolvedProps = workInProgress.pendingProps;

      let resolvedProps = resolveDefaultProps(type, unresolvedProps);

      resolvedProps = resolveDefaultProps(type.type, resolvedProps);
      return updateMemoComponent(
        current,
        workInProgress,
        type,
        resolvedProps,
        renderLanes
      );
    }
    case SimpleMemoComponent: {
      return updateSimpleMemoComponent(
        current,
        workInProgress,
        workInProgress.type,
        workInProgress.pendingProps,
        renderLanes
      );
    }
    case IncompleteClassComponent: {
      const Component = workInProgress.type;
      const unresolvedProps = workInProgress.pendingProps;
      const resolvedProps =
        workInProgress.elementType === Component
          ? unresolvedProps
          : resolveDefaultProps(Component, unresolvedProps);
      return mountIncompleteClassComponent(
        current,
        workInProgress,
        Component,
        resolvedProps,
        renderLanes
      );
    }
    case SuspenseListComponent: {
      return updateSuspenseListComponent(current, workInProgress, renderLanes);
    }
    case OffscreenComponent: {
      return updateOffscreenComponent(current, workInProgress, renderLanes);
    }
  }
}
```

在 `beginWork` 函数中，主要工作分为两部分：mount（初次渲染）和 update（更新）。该函数根据 Fiber.tag 的不同，决定是创建新的子节点（用于 mount 阶段）还是复用当前的子节点（用于 update 阶段）。

当 `current` 为 `null` 时表示这是初次渲染，此时 `beginWork` 根据不同的 Fiber.tag 调用对应的 mount 函数创建子 Fiber 节点。例如 `mountIndeterminateComponent` 用于 IndeterminateComponent 类型的 Fiber，`mountLazyComponent` 用于 LazyComponent 类型的 Fiber，`updateHostRoot` 用于根节点的 Fiber，`updateHostComponent` 用于原生 DOM 元素的 Fiber。在 mount 阶段不存在 bailout 的概念，因为所有节点都是第一次创建必须完整执行。

当 `current` 不为 `null` 时表示进入了 update 阶段，此时 `beginWork` 会进行一系列优化判断决定是否可以 bailout。首先比较 props 检查 `oldProps` 和 `newProps` 是否相同，然后检查 context 调用 `hasLegacyContextChanged()` 检查 context 是否变化。如果以上任一条件满足则标记需要更新：

```js
if (oldProps !== newProps || hasLegacyContextChanged()) {
  // props、context 发生变化，标记需要更新
  didReceiveUpdate = true;
}
```

如果 props 和 context 都没有变化，React 会进一步检查是否有调度的更新。`checkScheduledUpdateOrContext` 函数用于检查当前 Fiber 是否有调度的更新（通过 lanes 判断）以及依赖的 context 是否发生了变化：

```js
const hasScheduledUpdateOrContext = checkScheduledUpdateOrContext(
  current,
  renderLanes
);
```

如果这个函数返回 `false` 且当前 Fiber 节点没有捕获错误（DidCapture flag 未设置），则可以确认该节点不需要更新进入 bailout 流程：

```js
if (
  !hasScheduledUpdateOrContext &&
  (workInProgress.flags & DidCapture) === NoFlags
) {
  // 没有待处理的更新或 context 变化，可以 bailout
  didReceiveUpdate = false;
  return attemptEarlyBailoutIfNoScheduledUpdate(
    current,
    workInProgress,
    renderLanes
  );
}
```

这个判断逻辑确保只有在确实不需要更新时才会进入 bailout，避免错过必要的渲染。在 mount 阶段 React 根据 Fiber.tag 创建新的子节点，在 update 阶段通过比较旧的和新的属性以及检查上下文变化来决定是否需要更新。如果没有需要更新的内容 React 会通过早期跳出机制跳过当前节点从而减少不必要的渲染，这种设计使得 React 能高效地更新组件树避免不必要的工作提升渲染性能。

### Bailout 优化机制

bailout（逻辑）是 React Fiber 架构中的一个重要性能优化策略，它的核心思想是：当某个 Fiber 节点及其子树不需要更新时，跳过这部分的渲染工作，直接复用之前的结果。

#### 什么是 Bailout

bailout 英文短语翻译为"解救，纾困"，在源码中，`bailout` 用于判断子树节点是否完全复用，如果可以复用，则会跳过 fiber 树构造。

在 React 的渲染流程中，并不是所有组件都需要重新渲染。例如，当父组件更新时，如果子组件的 props 没有变化，且子组件本身也没有状态更新，那么子组件就可以直接复用上一次的渲染结果，无需重新执行渲染逻辑。这个过程就是 bailout。

#### Bailout 的触发条件

在 `beginWork` 函数中，React 会进行一系列检查来判断是否可以 bailout。主要的判断条件包括 `oldProps === newProps`（props 没有变化）、`!hasLegacyContextChanged()`（context 没有变化）、`!checkScheduledUpdateOrContext(current, renderLanes)`（当前 Fiber 没有调度的更新）、`(workInProgress.flags & DidCapture) === NoFlags`（没有错误捕获）。当以上条件都满足时 React 会认为当前节点不需要更新进入 bailout 流程。

bailout 机制在 `beginWork` 中有两个主要的执行路径：早期 bailout（`attemptEarlyBailoutIfNoScheduledUpdate`）和已完成工作的 bailout（`bailoutOnAlreadyFinishedWork`）。它们的执行流程如下图所示：

![20251227102832](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251227102832.png)

#### attemptEarlyBailoutIfNoScheduledUpdate（早期 bailout）

`attemptEarlyBailoutIfNoScheduledUpdate` 是 React 的一个重要优化步骤，在确认当前 Fiber 节点不需要更新后被调用。这个函数主要根据不同的 Fiber 类型执行相应的上下文处理（如 `pushHostContext`、`pushProvider` 等），然后调用 `bailoutOnAlreadyFinishedWork` 来决定是否完全跳过该节点及其子树。即使当前节点不需要更新，如果子节点需要更新仍然会克隆子节点并继续渲染。这个函数体现了 React 的细粒度优化：即使父组件不需要更新也要检查子组件是否需要更新。

下面是 `attemptEarlyBailoutIfNoScheduledUpdate` 的核心源码实现：

```js
function attemptEarlyBailoutIfNoScheduledUpdate(
  current: Fiber,
  workInProgress: Fiber,
  renderLanes: Lanes
) {
  switch (workInProgress.tag) {
    case HostRoot:
      pushHostRootContext(workInProgress);
      const root: FiberRoot = workInProgress.stateNode;
      pushRootTransition(workInProgress, root, renderLanes);
      resetHydrationState();
      break;
    case HostComponent:
      pushHostContext(workInProgress);
      break;
    case ClassComponent: {
      const Component = workInProgress.type;
      if (isLegacyContextProvider(Component)) {
        pushLegacyContextProvider(workInProgress);
      }
      break;
    }
    case HostPortal:
      pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
      break;
    case ContextProvider: {
      const newValue = workInProgress.memoizedProps.value;
      const context: ReactContext<any> = workInProgress.type._context;
      pushProvider(workInProgress, context, newValue);
      break;
    }
    case SuspenseComponent: {
      const state: SuspenseState | null = workInProgress.memoizedState;
      if (state !== null) {
        if (state.dehydrated !== null) {
          pushSuspenseContext(
            workInProgress,
            setDefaultShallowSuspenseContext(suspenseStackCursor.current)
          );
          workInProgress.flags |= DidCapture;
          return null;
        }

        const primaryChildFragment: Fiber = (workInProgress.child: any);
        const primaryChildLanes = primaryChildFragment.childLanes;
        if (includesSomeLane(renderLanes, primaryChildLanes)) {
          return updateSuspenseComponent(current, workInProgress, renderLanes);
        } else {
          pushSuspenseContext(
            workInProgress,
            setDefaultShallowSuspenseContext(suspenseStackCursor.current)
          );
          const child = bailoutOnAlreadyFinishedWork(
            current,
            workInProgress,
            renderLanes
          );
          if (child !== null) {
            return child.sibling;
          } else {
            return null;
          }
        }
      } else {
        pushSuspenseContext(
          workInProgress,
          setDefaultShallowSuspenseContext(suspenseStackCursor.current)
        );
      }
      break;
    }
    case SuspenseListComponent: {
      const didSuspendBefore = (current.flags & DidCapture) !== NoFlags;
      let hasChildWork = includesSomeLane(
        renderLanes,
        workInProgress.childLanes
      );

      if (didSuspendBefore) {
        if (hasChildWork) {
          return updateSuspenseListComponent(
            current,
            workInProgress,
            renderLanes
          );
        }
        workInProgress.flags |= DidCapture;
      }

      const renderState = workInProgress.memoizedState;
      if (renderState !== null) {
        renderState.rendering = null;
        renderState.tail = null;
        renderState.lastEffect = null;
      }
      pushSuspenseContext(workInProgress, suspenseStackCursor.current);

      if (hasChildWork) {
        break;
      } else {
        return null;
      }
    }
    case OffscreenComponent: {
      workInProgress.lanes = NoLanes;
      return updateOffscreenComponent(current, workInProgress, renderLanes);
    }
  }
  return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
}
```

这个函数会针对不同类型的 Fiber 节点进行上下文相关的处理，确保即使跳过渲染，上下文栈也能正确维护。最后调用 `bailoutOnAlreadyFinishedWork` 来完成最终的 bailout 判断。

#### bailoutOnAlreadyFinishedWork（最终 bailout）

`bailoutOnAlreadyFinishedWork` 是 bailout 机制的核心函数，它负责做最终的判断：是完全跳过该节点及其子树还是需要继续处理子节点。如果当前节点的 `childLanes` 中没有包含当前渲染的 `renderLanes` 说明整个子树都不需要更新直接返回 `null` 进入回溯阶段，如果子节点中包含需要更新的 lanes 则调用 `cloneChildFibers` 克隆子节点并返回子节点继续向下遍历。这种设计体现了 React 的精细化优化策略：即使当前节点可以 bailout 也要检查子树是否有更新需求。

下面是 `bailoutOnAlreadyFinishedWork` 的核心源码实现：

```ts
function bailoutOnAlreadyFinishedWork(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes
): Fiber | null {
  if (current !== null) {
    workInProgress.dependencies = current.dependencies;
  }

  markSkippedUpdateLanes(workInProgress.lanes);

  if (!includesSomeLane(renderLanes, workInProgress.childLanes)) {
    // 渲染优先级不包括 workInProgress.childLanes, 表明子节点也无需更新. 返回null, 直接进入回溯阶段.
    return null;
  }

  // 本 fiber 虽然不用更新，但是子节点需要更新。clone 并返回子节点
  cloneChildFibers(current, workInProgress);
  return workInProgress.child;
}
```

这个函数首先将 `current` 的依赖关系复制到 `workInProgress` 确保依赖追踪的连续性，然后调用 `markSkippedUpdateLanes` 标记哪些 lanes 被跳过了。接着通过 `includesSomeLane(renderLanes, workInProgress.childLanes)` 判断子树是否需要更新，如果子树不需要更新返回 `null` 直接进入回溯阶段，如果子树需要更新调用 `cloneChildFibers` 克隆子节点并返回。

`cloneChildFibers` 内部调用 `createWorkInProgress` 来构造新的 Fiber 节点。在构建过程中 React 会优先复用 `workInProgress.alternate`（即复用现有的 Fiber 节点），只有在无法复用时才会创建新的 Fiber 对象。这种机制通过复用已存在的节点避免了不必要的内存分配。

#### Bailout 的优化效果

通过 bailout 机制 React 可以显著减少不必要的渲染工作。它可以跳过组件函数的执行不需要重新调用组件函数避免了函数执行开销，跳过 Diff 算法不需要对子节点进行 reconciliation 节省了 Diff 时间，减少内存分配复用现有的 Fiber 节点减少新对象的创建，提升渲染性能特别是在大型组件树中 bailout 可以剪掉大量不必要的分支遍历。

一个典型的使用场景如下所示：

```jsx
function Parent() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>Count: {count}</button>
      <Child /> {/* Child 的 props 没有变化，会 bailout */}
    </div>
  );
}

function Child() {
  console.log("Child 渲染"); // 当 Parent 更新时，这里不会执行
  return <div>I am child</div>;
}
```

在这个例子中，当点击按钮更新 `count` 时，`Parent` 组件会重新渲染，但 `Child` 组件由于 props 没有变化且没有自身状态更新，会触发 bailout，不会重新执行组件函数。

#### Bailout 与 React.memo 的关系

`React.memo` 和 bailout 机制是相辅相成的。`React.memo` 在组件层面进行浅比较决定是否需要重新渲染组件，bailout 机制在 Fiber 层面进行更细粒度的优化即使没有使用 `React.memo` React 也会通过 bailout 机制尽可能地跳过不必要的渲染。使用 `React.memo` 可以提高 bailout 的命中率因为它在组件层面就阻止了不必要的渲染。

### updateXXX 函数

updateXXX 函数主要用于处理不同类型组件（如 HostRoot、HostComponent、ClassComponent 等）的更新。每种组件类型会有对应的更新函数这些函数负责执行组件的状态更新、子节点的重新计算等操作。下面选取 `updateFunctionComponent` 作为示例进行讲解：

```ts
function updateFunctionComponent(
  current,
  workInProgress,
  Component,
  nextProps: any,
  renderLanes
) {
  let context;
  const unmaskedContext = getUnmaskedContext(workInProgress, Component, true);
  context = getMaskedContext(workInProgress, unmaskedContext);

  prepareToReadContext(workInProgress, renderLanes);

  let nextChildren = renderWithHooks(
    current,
    workInProgress,
    Component,
    nextProps,
    context,
    renderLanes
  );

  if (current !== null && !didReceiveUpdate) {
    // 这是更新阶段，但组件不需要重新渲染，进入 bailout 流程
    bailoutHooks(current, workInProgress, renderLanes);
    return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
  }

  // Mark the component as having performed work
  workInProgress.flags |= PerformedWork;

  reconcileChildren(current, workInProgress, nextChildren, renderLanes);
  return workInProgress.child;
}
```

在 `updateFunctionComponent` 中首先通过 `getUnmaskedContext` 和 `getMaskedContext` 获取并处理上下文数据确保函数组件能正确访问 context，然后调用 `renderWithHooks` 执行函数组件的渲染逻辑。这个函数会执行组件函数处理所有的 Hooks（如 `useState`、`useEffect` 等）并返回组件的子元素（`nextChildren`）。如果 `current !== null && !didReceiveUpdate` 说明这是更新阶段且组件不需要重新渲染会调用 `bailoutHooks` 和 `bailoutOnAlreadyFinishedWork` 进行优化。

> renderWithHooks 会在后面 hooks 章节讲

```ts
nextChildren = renderWithHooks(
  current,
  workInProgress,
  Component,
  nextProps,
  context,
  renderLanes
);
```

这样子就对应上了，是我们代码里面的子节点：

![20250929100519](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250929100519.png)

`workInProgress.flags |= PerformedWork` 这行代码标记 `workInProgress` 为已完成渲染确保渲染过程中的副作用被正确处理。接下来调用 `reconcileChildren(current, workInProgress, nextChildren, renderLanes)` 协调子节点进行调和，这一步是 Fiber 渲染的核心。React 会比较当前组件的子节点 `current.child` 和新计算的子节点（`nextChildren`）根据差异决定哪些部分需要更新。React 会确保只更新那些发生变化的部分从而提高渲染效率。最后返回更新后的子节点作为该组件渲染后的结果。

值得注意的是在 `updateFunctionComponent` 中也有 bailout 的检查。即使执行了 `renderWithHooks` 如果 React 判断组件不需要更新仍然会进入 bailout 流程跳过后续的 reconciliation 工作：

```ts
if (current !== null && !didReceiveUpdate) {
  // 这是更新阶段，但组件不需要重新渲染，进入 bailout 流程
  bailoutHooks(current, workInProgress, renderLanes);
  return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
}
```

`updateFunctionComponent` 的完整执行流程如下图所示：

![20260116004617](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116004617.png)

## 总结

在 React 中探寻阶段（beginWork）是 Fiber 渲染流程的关键部分。它是 Fiber 树构建中的第一个阶段主要负责对每个 Fiber 节点进行处理决定如何执行组件更新、构建子节点以及确定是否有必要进行进一步的工作。

React 会根据当前节点的属性（props）与新的属性（newProps）进行比较判断是否需要更新该节点。如果需要更新 React 会继续处理这个节点的子节点。如果没有发生变化（例如 props 没有变化且没有上下文更新）React 会通过 bailout 机制跳过不必要的渲染工作。这包括早期 bailout（`attemptEarlyBailoutIfNoScheduledUpdate`）在确认不需要更新后立即退出以及子树检查（`bailoutOnAlreadyFinishedWork`）即使当前节点可以跳过也要检查子树是否需要更新。这种机制可以大幅减少渲染工作量提升性能。

对于需要更新的节点 React 会根据类型（如函数组件、类组件、原生 DOM 等）调用不同的更新方法（例如 `updateFunctionComponent`、`updateClassComponent` 等）处理该节点的更新并继续处理它的子节点。在探寻阶段 React 会深度优先遍历每个 Fiber 节点逐一处理它们及其子节点直到所有需要更新的节点都被处理完。

在 `beginWork` 中 React 会对每个节点进行相应的处理（如创建、更新、bailout 等）。这个阶段是 Fiber 树构建的基础决定了更新的顺序与是否需要对子节点进行更新确保渲染的有效性和高效性。总的来说探寻阶段就是对节点进行遍历、比较、处理的阶段它标志着 Fiber 树更新的开始。而 bailout 机制则是这个阶段最重要的性能优化手段通过精确判断哪些节点可以跳过实现了 React 高效的渲染性能。


## 学习导航

- 上一篇：[13. 虚拟DOM](13-虚拟DOM.md)
- 下一篇：[15. fiber——回溯阶段（completeWork）](15-fiber-回溯阶段completeWork.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
