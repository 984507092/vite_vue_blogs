---
title: "useState 源码解析"
description: "React 源码系列第 18 篇：useState 源码解析。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/18. useState 源码解析.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useState 源码解析

<MechanismDiagram id="react-hook-slots-state-queue" title="Hook：稳定调用槽位与状态更新队列" />

**读图：** 左列表示挂载时按调用次序建立 Hook 记录，更新时按相同次序复用；若条件分支跳过一个普通 Hook，后面的调用会对不上原来的记录。右列以状态 Hook 为例，dispatch 把更新加入对应队列并请求调度，下次渲染按选定优先级计算新状态。这里并非每种 Hook 都有相同的状态队列；ref保存对象、effect保存副作用描述，必须区分其负载。当前正在执行的函数仍读取本轮快照。

> **来源说明**：本页整理自用户提供的本地资料「18. useState 源码解析.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

useState 是 React 中最常用的 Hook，用于在函数组件中添加状态管理能力。它返回一个状态值和更新该状态的函数，每次调用更新函数都会触发组件重新渲染。

本文将深入解析 useState 的源码实现，包括首次渲染（mount）和更新渲染（update）两个阶段的完整流程，以及状态更新的调度机制。

为了让干扰最小化，我们从一个最简单的示例开始：

```js
function App() {
  const [count, setCount] = useState(1);
  return (
    <div>
      <div onClick={() => setCount(count + 1)}>{count}</div>
    </div>
  );
}
```

这个示例展示了 useState 的基本用法：初始值为 1，点击时调用 setCount 更新状态。接下来我们将深入源码，看看 React 是如何实现这个简单而强大的功能的。

## 从 render 流程进入 useState

在 render 过程中，React 通过 `beginWork` 阶段识别 Fiber 的 tag 进入不同的处理流程。当遇到函数组件时，会判断其 tag 为 `IndeterminateComponent`（尚未确定具体类型的组件）或 `FunctionComponent`，然后调用 `mountIndeterminateComponent` 或 `updateFunctionComponent`。这些函数内部都会调用 `renderWithHooks` 来执行函数组件。

### renderWithHooks：Dispatcher 切换的核心

`renderWithHooks` 是执行函数组件的入口，它负责设置 Hook 执行环境，最关键的就是根据组件状态选择对应的 Dispatcher。整个流程可以分为三个阶段：初始化和 Dispatcher 选择、组件执行和重渲染处理、清理和返回。

#### 阶段一：初始化和 Dispatcher 选择

这个阶段首先保存全局变量（renderLanes 和 currentlyRenderingFiber），重置 Fiber 节点的 Hook 相关状态，然后根据 current 是否存在判断是首次渲染还是更新，设置对应的 Dispatcher，最后执行组件函数。

![20260110234653](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110234653.png)

#### 阶段二：重渲染处理

这个阶段处理渲染期间产生的更新（比如在组件体内调用 setState）。如果检测到有更新，检查重渲染次数是否超过 25 次，如果超过就抛出错误防止无限循环，否则重置 Hook 链表并重新执行组件。这个过程会循环进行，直到渲染期间不再产生新的更新。

![20260110234731](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110234731.png)

#### 阶段三：清理和返回

最后阶段将 Dispatcher 设置为 ContextOnlyDispatcher，防止在非渲染时机错误调用 Hook，清理所有全局变量，返回组件的子元素。

![20260110234812](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110234812.png)

现在让我们看源码实现：

```ts
// react-reconciler/src/ReactFiberHooks.old.js
export function renderWithHooks<Props, SecondArg>(
  current: Fiber | null, // 当前页面使用的 Fiber（双缓冲中的 current tree）
  workInProgress: Fiber, // 正在构造的 Fiber（双缓冲中的 workInProgress tree）
  Component: (p: Props, arg: SecondArg) => any, // 组件函数
  props: Props,
  secondArg: SecondArg,
  nextRenderLanes: Lanes
): any {
  // 1. 保存全局变量，供后续 Hook 使用
  renderLanes = nextRenderLanes;
  currentlyRenderingFiber = workInProgress;

  // 2. 重置 Fiber 节点的 Hook 相关状态
  workInProgress.memoizedState = null; // 清空 Hook 链表
  workInProgress.updateQueue = null; // 清空更新队列
  workInProgress.lanes = NoLanes; // 清空优先级

  // 3. 核心：根据是否首次渲染，设置对应的 Dispatcher
  ReactCurrentDispatcher.current =
    current === null || current.memoizedState === null
      ? HooksDispatcherOnMount // 首次渲染
      : HooksDispatcherOnUpdate; // 更新渲染

  // 4. 执行组件函数，组件内的 Hook 调用会使用上面设置的 Dispatcher
  let children = Component(props, secondArg);

  // 5. 处理渲染期间产生的更新（render 中调用 setState）
  if (didScheduleRenderPhaseUpdateDuringThisPass) {
    let numberOfReRenders = 0;
    do {
      didScheduleRenderPhaseUpdateDuringThisPass = false;

      if (numberOfReRenders >= RE_RENDER_LIMIT) {
        throw new Error("Too many re-renders.");
      }
      numberOfReRenders += 1;

      // 重置 Hook 链表，准备重新执行
      currentHook = null;
      workInProgressHook = null;
      workInProgress.updateQueue = null;

      // 切换到 Rerender Dispatcher
      ReactCurrentDispatcher.current = HooksDispatcherOnRerender;

      // 重新执行组件
      children = Component(props, secondArg);
    } while (didScheduleRenderPhaseUpdateDuringThisPass);
  }

  // 6. 组件执行完毕，设置为 ContextOnlyDispatcher 防止在非渲染时调用 Hook
  ReactCurrentDispatcher.current = ContextOnlyDispatcher;

  // 7. 清理全局变量
  renderLanes = NoLanes;
  currentlyRenderingFiber = null;
  currentHook = null;
  workInProgressHook = null;

  return children;
}
```

`renderWithHooks` 的执行流程：首先保存当前渲染的优先级和 Fiber 节点到全局变量，重置 Hook 链表和更新队列，然后根据 current 是否存在判断首次渲染还是更新并设置对应的 Dispatcher。执行组件函数时，组件内调用的所有 Hook 都会使用设置好的 Dispatcher，如果渲染期间又调用了 setState 则使用 HooksDispatcherOnRerender 立即重新渲染，最后将 Dispatcher 设为 ContextOnlyDispatcher 防止在非渲染时机错误调用 Hook。

### HooksDispatcherOnMount 和 HooksDispatcherOnUpdate

这两个对象是 React Hooks 系统的核心，它们的 key 都是 Hook 的名称（如 useState、useEffect 等），value 是对应的实现函数。React 通过在不同时机切换这两个 Dispatcher，让相同的 Hook 调用执行不同的逻辑。mount 阶段需要创建初始状态和数据结构，而 update 阶段需要处理更新队列和计算新状态，两者的实现完全不同。

```ts
// react-reconciler/src/ReactFiberHooks.old.js
const HooksDispatcherOnMount: Dispatcher = {
  useState: mountState, // 首次渲染使用 mountState
  useEffect: mountEffect,
  useReducer: mountReducer,
  useRef: mountRef,
  useMemo: mountMemo,
  useCallback: mountCallback,
  // ... 其他 Hooks
};

const HooksDispatcherOnUpdate: Dispatcher = {
  useState: updateState, // 更新渲染使用 updateState
  useEffect: updateEffect,
  useReducer: updateReducer,
  useRef: updateRef,
  useMemo: updateMemo,
  useCallback: updateCallback,
  // ... 其他 Hooks
};
```

当组件首次渲染时，`renderWithHooks` 将 `ReactCurrentDispatcher.current` 设置为 `HooksDispatcherOnMount`，此时调用 `useState(0)` 实际执行的是 `mountState(0)`。当组件更新时，设置为 `HooksDispatcherOnUpdate`，调用 `useState(0)` 实际执行的是 `updateState(0)`。这种设计让用户只需要记住一个 API，React 内部自动处理不同阶段的逻辑差异。

## useState 的调用流程

当我们在组件中调用 `useState(1)` 时，实际上会经历一个从用户代码到内部实现的调用链。让我们通过流程图来理解这个过程：

![20260110234858](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110234858.png)

下面是具体的源码实现：

```ts
// react/src/ReactHooks.js
export function useState<S>(
  initialState: (() => S) | S
): [S, Dispatch<BasicStateAction<S>>] {
  // 获取当前的 Dispatcher
  const dispatcher = resolveDispatcher();
  // 调用 dispatcher 上的 useState 方法
  return dispatcher.useState(initialState);
}

function resolveDispatcher() {
  const dispatcher = ReactCurrentDispatcher.current;
  if (dispatcher === null) {
    throw new Error(
      "Invalid hook call. Hooks can only be called inside of the body of a function component."
    );
  }
  return dispatcher;
}
```

首次渲染时，`dispatcher.useState` 实际调用的是 `mountState`，而更新时调用的是 `updateState`。

## Mount 阶段：mountState

首次渲染时，`useState(1)` 会调用 `mountState`。这个函数的主要任务是创建 Hook 对象、初始化状态、创建更新队列、生成 dispatch 函数。让我们先通过流程图了解整个过程：

![20260110235011](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110235011.png)

下面是 `mountState` 的源码实现：

```ts
// react-reconciler/src/ReactFiberHooks.old.js
function mountState<S>(
  initialState: (() => S) | S
): [S, Dispatch<BasicStateAction<S>>] {
  // 1. 创建 Hook 对象并加入链表
  const hook = mountWorkInProgressHook();

  // 2. 处理初始状态（支持函数）
  if (typeof initialState === "function") {
    initialState = initialState();
  }

  // 3. 保存初始状态
  hook.memoizedState = hook.baseState = initialState;

  // 4. 创建更新队列
  const queue: UpdateQueue<S, BasicStateAction<S>> = {
    pending: null,
    interleaved: null,
    lanes: NoLanes,
    dispatch: null,
    lastRenderedReducer: basicStateReducer,
    lastRenderedState: initialState,
  };
  hook.queue = queue;

  // 5. 创建并绑定 dispatch 函数
  const dispatch: Dispatch<BasicStateAction<S>> = (queue.dispatch =
    dispatchSetState.bind(null, currentlyRenderingFiber, queue));

  // 6. 返回 [state, setState]
  return [hook.memoizedState, dispatch];
}
```

`mountState` 的执行步骤：

![20260110235102](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110235102.png)

`mountState` 首先调用 `mountWorkInProgressHook` 创建新的 Hook 对象并加入链表，然后处理初始状态（如果是函数则执行获取值，否则直接使用），将初始状态同时保存到 `memoizedState` 和 `baseState`，创建 UpdateQueue 对象管理后续的状态更新，通过 `bind` 绑定 fiber 和 queue 创建 dispatch 函数，最后返回状态值和 dispatch 函数供组件使用。

### mountWorkInProgressHook：创建 Hook 对象

`mountWorkInProgressHook` 负责创建 Hook 对象并维护 Hook 链表，确保 Hooks 按调用顺序排列。这个函数的设计非常巧妙，通过全局变量 `workInProgressHook` 追踪当前处理到哪个 Hook，每次调用都会创建新的 Hook 对象并追加到链表尾部。

![20260110235616](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110235616.png)

源码实现：

```ts
function mountWorkInProgressHook(): Hook {
  // 创建新的 Hook 对象
  const hook: Hook = {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null,
  };

  if (workInProgressHook === null) {
    // 第一个 Hook，设置为链表头节点
    currentlyRenderingFiber.memoizedState = workInProgressHook = hook;
  } else {
    // 追加到链表尾部
    workInProgressHook = workInProgressHook.next = hook;
  }

  return workInProgressHook;
}
```

这个函数确保所有 Hook 按调用顺序形成链表。如果 `workInProgressHook` 为 null，说明这是第一个 Hook，将其设置为 Fiber 的 `memoizedState`（链表头节点）；否则追加到当前 Hook 的 `next`。这就是为什么 Hooks 必须在组件顶层按相同顺序调用的原因——React 依靠调用顺序来确定每个 Hook 对应链表中的哪个节点。

假设我们有这样的代码：

```jsx
import React, { useState } from "react";

const App = () => {
  const [count, setCount] = useState(1);
  const [count1, setCount1] = useState(2);
  const [count2, setCount2] = useState(3);
  const [count3, setCount3] = useState(() => 4);

  return <div>1</div>;
};

export default App;
```

在浏览器中通过控制台我们可以看到如下输出：

![20260110201804](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110201804.png)

在这个组件中，我们调用了 4 次 `useState`，React 会为每次调用创建一个 Hook 对象，并通过 `next` 指针将它们串联成链表。

让我们通过图示来理解这个 Hook 链表的结构：

![20260110195845](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110195845.png)

从图中可以清楚地看到整个 Hook 链表的结构：

1. Fiber 节点的 memoizedState 指向第一个 Hook（Hook1），这是 Hook 链表的入口点
2. Hook1（`useState(1)`）存储状态值 1，包含 memoizedState、baseState 和 queue 三个核心字段，通过 next 指针指向 Hook2
3. Hook2（`useState(2)`）存储状态值 2，同样包含完整的 Hook 数据结构，通过 next 指向 Hook3
4. Hook3（`useState(3)`）存储状态值 3，继续通过 next 指向 Hook4
5. Hook4（`useState(() => 4)`）存储状态值 4，它的 next 指向 null，标志着链表的结束

每个 Hook 对象的关键字段：

- memoizedState：存储当前的状态值
- baseState：存储基础状态值，用于处理优先级更新时的状态计算
- queue：UpdateQueue 对象，用于管理该 Hook 的所有状态更新
- next：指向下一个 Hook 的指针，形成单向链表

这个链表结构确保了 React 能够在每次渲染时按照相同的顺序访问到每个 Hook。当组件更新时，React 会从 `fiber.memoizedState` 开始，沿着 next 指针遍历整个链表，依次处理每个 useState 的更新。这也解释了为什么不能在条件语句或循环中调用 Hooks，如果 Hooks 的调用顺序改变，链表结构就会错乱，导致状态错配。

## 触发更新：dispatchSetState

当用户点击按钮调用 `setCount(count + 1)` 时，实际执行的是 `dispatchSetState` 函数。这个函数是 setState 的真正实现，负责创建 Update 对象、进行性能优化、将更新加入队列、调度渲染。整个流程可以分为以下几个关键步骤，让我们先通过流程图理解：

![20260110202524](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110202524.png)

下面是 `dispatchSetState` 的核心源码实现：

```ts
function dispatchSetState<S, A>(
  fiber: Fiber,
  queue: UpdateQueue<S, A>,
  action: A
): void {
  // 1. 获取更新优先级（不同事件类型有不同优先级）
  const lane = requestUpdateLane(fiber);

  // 2. 创建 Update 对象
  const update: Update<S, A> = {
    lane,
    action,
    hasEagerState: false,
    eagerState: null,
    next: null,
  };

  // 3. 判断是否在渲染阶段更新
  if (isRenderPhaseUpdate(fiber)) {
    // 在渲染阶段调用 setState，加入特殊队列处理
    enqueueRenderPhaseUpdate(queue, update);
  } else {
    const alternate = fiber.alternate;

    // 4. Eager State 优化：当前没有待处理的更新时，可以提前计算状态
    if (
      fiber.lanes === NoLanes &&
      (alternate === null || alternate.lanes === NoLanes)
    ) {
      const lastRenderedReducer = queue.lastRenderedReducer;
      if (lastRenderedReducer !== null) {
        try {
          const currentState = queue.lastRenderedState;
          const eagerState = lastRenderedReducer(currentState, action);
          update.hasEagerState = true;
          update.eagerState = eagerState;

          // 如果新旧状态相同（Object.is），跳过渲染
          if (is(eagerState, currentState)) {
            enqueueConcurrentHookUpdateAndEagerlyBailout(
              fiber,
              queue,
              update,
              lane
            );
            return;
          }
        } catch (error) {
          // 计算失败，继续正常流程
        }
      }
    }

    // 5. 将 Update 加入环形链表
    const root = enqueueConcurrentHookUpdate(fiber, queue, update, lane);

    // 6. 调度更新
    if (root !== null) {
      const eventTime = requestEventTime();
      scheduleUpdateOnFiber(root, fiber, lane, eventTime);
      entangleTransitionUpdate(root, queue, lane);
    }
  }
}

// 判断是否在渲染阶段更新
function isRenderPhaseUpdate(fiber: Fiber): boolean {
  const alternate = fiber.alternate;
  return (
    fiber === currentlyRenderingFiber ||
    (alternate !== null && alternate === currentlyRenderingFiber)
  );
}
```

dispatchSetState 的执行流程分析：

首先获取更新优先级。React 通过 `requestUpdateLane` 为不同类型的事件分配不同的优先级，比如用户点击事件通常是高优先级，而网络请求回调可能是低优先级。这个优先级信息会被存储在 Update 对象中，用于后续的调度决策。

接着创建 Update 对象。这个对象包含了本次状态更新的所有必要信息，包括优先级（lane）、新状态值或更新函数（action）、以及用于性能优化的 eager state 相关字段。

然后判断是否在渲染阶段更新。如果在组件渲染过程中调用 setState（比如直接在函数组件体内调用），这种情况需要特殊处理，通过 `enqueueRenderPhaseUpdate` 加入专门的队列，避免无限循环渲染。

如果不在渲染阶段，React 会尝试进行 Eager State 优化。这是一个重要的性能优化点，当 Fiber 节点当前没有待处理的更新时（`fiber.lanes === NoLanes`），React 会立即调用 reducer 函数计算新状态，并通过 `Object.is` 比较新旧状态。如果状态没有变化，就直接返回，避免触发不必要的重渲染。这种优化在频繁调用 setState 但状态值没有实际改变的场景下非常有效。

如果需要继续更新流程，Update 对象会被加入到 UpdateQueue 的环形链表中。通过 `enqueueConcurrentHookUpdate` 函数完成这个操作，它会将新的 Update 插入到链表末尾，并保持链表的环形结构。

最后调度更新。调用 `scheduleUpdateOnFiber` 将更新任务提交给 React 的调度器，触发组件的重新渲染流程。同时 `entangleTransitionUpdate` 会处理优先级相关的逻辑，确保相关的更新能够正确协调。

### Eager State 优化机制

Eager State 是 React 在 `dispatchSetState` 中实现的性能优化，用于避免不必要的重渲染。当调用 `setState(0)` 但当前状态已经是 0 时，如果没有这个优化，React 仍会执行完整的渲染流程（创建 Update、调度更新、重新执行组件、diff 对比），虽然最终不更新 DOM 但会消耗 CPU 资源。

Eager State 的工作原理：在 `dispatchSetState` 中，如果当前没有待处理的更新（`fiber.lanes === NoLanes`），React 会立即调用 reducer 计算新状态，通过 `Object.is` 比较新旧值。如果相同，就跳过渲染，只将 Update 加入队列但不触发调度。如果后续有其他更新触发了渲染，`updateReducer` 会检查 `update.hasEagerState`，直接使用已计算的 `eagerState`，避免重复计算。

这个优化在频繁调用 setState 但值经常相同的场景下特别有效，比如防抖节流、条件更新、受控组件的值回退等。

### enqueueRenderPhaseUpdate：渲染阶段更新处理

在 `dispatchSetState` 中，如果检测到当前正在渲染阶段（通过 `isRenderPhaseUpdate` 判断），就会调用 `enqueueRenderPhaseUpdate` 来处理这种特殊情况。这个函数的作用是将更新加入队列，但不会立即调度渲染，而是等当前渲染结束后重新启动渲染流程。

```ts
function enqueueRenderPhaseUpdate<S, A>(
  queue: UpdateQueue<S, A>,
  update: Update<S, A>
): void {
  // 标记发生了渲染阶段更新
  didScheduleRenderPhaseUpdateDuringThisPass = didScheduleRenderPhaseUpdate =
    true;

  const pending = queue.pending;
  if (pending === null) {
    // 第一个更新，创建环形链表
    update.next = update;
  } else {
    // 插入到环形链表中
    update.next = pending.next;
    pending.next = update;
  }
  queue.pending = update;
}
```

这个函数处理的是一种特殊场景，当在函数组件体内直接调用 setState 时会触发。比如下面的代码：

```jsx
function App() {
  const [count, setCount] = useState(0);

  // 错误示例：在渲染过程中直接调用 setState
  setCount(1);

  return <div>{count}</div>;
}
```

在这种情况下，如果不进行特殊处理，会导致无限循环渲染。`enqueueRenderPhaseUpdate` 的处理策略是将更新加入队列，设置 `didScheduleRenderPhaseUpdateDuringThisPass` 标志为 true。React 在 `renderWithHooks` 函数中会检测这个标志，如果为 true，会重新执行组件函数，并应用这些渲染阶段产生的更新。这个过程最多会重试 25 次（`RE_RENDER_LIMIT`），如果超过限制就会抛出错误，防止无限循环。

### basicStateReducer：useState 的状态计算函数

在 `dispatchSetState` 和 `updateState` 中，都会使用 reducer 函数来计算新的状态值。对于 useState 来说，这个 reducer 就是 `basicStateReducer`：

```ts
function basicStateReducer<S>(state: S, action: BasicStateAction<S>): S {
  return typeof action === "function" ? action(state) : action;
}
```

这个函数虽然只有一行，但承担着 useState 状态计算的核心逻辑。它处理了两种形式的状态更新：

第一种是直接传值的方式，比如 `setCount(1)`，此时 action 就是新的状态值 1，直接返回这个值即可。

第二种是传入函数的方式，比如 `setCount(count => count + 1)`，此时 action 是一个函数，需要将当前状态作为参数传入这个函数，函数的返回值就是新的状态值。这种方式常用于需要基于旧状态计算新状态的场景，可以避免闭包陷阱的问题。

`basicStateReducer` 在两个关键时刻会被调用：一是在 `dispatchSetState` 的 Eager State 优化阶段，用于提前计算新状态并判断是否需要触发渲染；二是在 `updateState` 阶段，通过 `updateReducer` 遍历 Update 链表，依次计算最终的状态值。

### enqueueConcurrentHookUpdate：将更新加入并发队列

在 `dispatchSetState` 中，如果不满足 Eager State 优化的条件，或者新旧状态不同，就需要将 Update 加入队列并调度渲染。这个工作由 `enqueueConcurrentHookUpdate` 函数完成：

```ts
function enqueueConcurrentHookUpdate<S, A>(
  fiber: Fiber,
  queue: HookQueue<S, A>,
  update: HookUpdate<S, A>,
  lane: Lane
): FiberRoot | null {
  const interleaved = queue.interleaved;
  if (interleaved === null) {
    // 第一个更新，创建环形链表
    update.next = update;
    // 将队列加入全局的并发更新队列
    pushConcurrentUpdateQueue(queue);
  } else {
    // 插入到环形链表中
    update.next = interleaved.next;
    interleaved.next = update;
  }
  queue.interleaved = update;

  // 标记从当前 Fiber 到根节点的更新优先级
  return markUpdateLaneFromFiberToRoot(fiber, lane);
}
```

这个函数的核心作用是将 Update 对象加入到 `queue.interleaved` 队列中。你可能注意到，我们之前提到的环形链表是存储在 `queue.pending` 中，那么 `queue.interleaved` 是什么呢？

在 React 18 的并发模式下，更新可能发生在渲染过程中。为了处理这种情况，React 使用了两个队列：`pending` 队列存储渲染开始前就已经存在的更新，`interleaved` 队列存储渲染过程中新产生的更新。当 `renderWithHooks` 开始执行时，会将当前的 `pending` 队列转移到 Hook 对象的 `baseQueue` 中进行处理。如果在处理过程中又产生了新的更新，这些更新会先放到 `interleaved` 队列，等当前渲染结束后，再合并到 `pending` 队列中。

`pushConcurrentUpdateQueue` 函数会将这个队列加入到全局的并发更新队列数组中，这样 React 就能在渲染结束后统一处理这些队列。

最后通过 `markUpdateLaneFromFiberToRoot` 向上遍历 Fiber 树，标记从当前节点到根节点路径上所有 Fiber 的更新优先级，并返回 FiberRoot。这样 React 调度器就知道哪些 Fiber 需要更新，以及它们的优先级是什么。

### enqueueConcurrentHookUpdateAndEagerlyBailout：Eager State 优化的队列操作

当 Eager State 优化检测到新旧状态相同时，会调用 `enqueueConcurrentHookUpdateAndEagerlyBailout`：

```ts
function enqueueConcurrentHookUpdateAndEagerlyBailout<S, A>(
  fiber: Fiber,
  queue: HookQueue<S, A>,
  update: HookUpdate<S, A>,
  lane: Lane
): void {
  const interleaved = queue.interleaved;
  if (interleaved === null) {
    // 第一个更新，创建环形链表
    update.next = update;
    // 将队列加入全局的并发更新队列
    pushConcurrentUpdateQueue(queue);
  } else {
    // 插入到环形链表中
    update.next = interleaved.next;
    interleaved.next = update;
  }
  queue.interleaved = update;

  // 注意：这里没有调用 markUpdateLaneFromFiberToRoot
  // 也没有返回 FiberRoot，意味着不会触发调度
}
```

这个函数与 `enqueueConcurrentHookUpdate` 非常相似，都是将 Update 加入到 `interleaved` 队列中。但关键区别在于：它不会调用 `markUpdateLaneFromFiberToRoot`，也不会返回 FiberRoot。

这意味着什么呢？虽然 Update 对象被创建并加入了队列，但由于没有标记 Fiber 的更新优先级，也没有返回 FiberRoot 给调度器，所以不会触发重新渲染。这就是 "Bailout"（提前退出）的含义。

但是，Update 对象依然被保留在队列中。这样做的好处是，如果后续有其他状态更新触发了渲染，这个 Update 也会被处理。虽然它的状态值没有变化，但 Update 对象本身会参与整个更新流程，确保状态计算的一致性。这种设计在处理多个连续的 setState 调用时特别重要，即使某些调用的状态值没变，也要保持更新队列的完整性。

### Update 对象与环形链表

每次调用 setState 都会创建一个 Update 对象，多个 Update 通过 next 指针形成环形链表。这种环形链表结构有三个关键特性：插入操作时间复杂度为 O(1)，遍历总是从第一个节点开始（通过 `pending.next` 访问），完美保持插入顺序。让我们通过图示理解环形链表的构建过程：

![20260110202616](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110202616.png)

从图中可以看到，第一次 setState 时，Update1 的 next 指向自己形成最小环，queue.pending 指向 Update1。第二次 setState 时，Update2 插入到链表中，Update2.next 指向 Update1，Update1.next 指向 Update2，queue.pending 更新为 Update2。依此类推，每次新的 Update 都会插入到 pending 和第一个节点之间，pending 始终指向最新插入的节点，而 pending.next 始终指向第一个节点，这样就保证了更新按照正确的顺序被处理。

## Update 阶段：updateState

当用户触发更新后，React 重新渲染组件，此时调用 `useState(1)` 会进入 `updateState`。这个函数负责从更新队列中取出所有 Update，按优先级计算出新状态。让我们通过流程图理解整个过程：

![20260110235942](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110235942.png)

当组件因为状态更新而重新渲染时，再次调用 `useState(1)` 就会进入更新阶段。此时不再执行 `mountState`，而是执行 `updateState`。这个函数的核心任务是从更新队列中取出所有的 Update 对象，按照它们的优先级依次计算，最终得到新的状态值。

```ts
function updateState<S>(
  initialState: (() => S) | S
): [S, Dispatch<BasicStateAction<S>>] {
  // updateState 实际是 updateReducer 的特例
  return updateReducer(basicStateReducer, initialState);
}
```

可以看到，`updateState` 本身非常简洁，它直接调用 `updateReducer`，并传入 `basicStateReducer` 作为 reducer 函数。这种设计让 useState 和 useReducer 共享了同一套更新逻辑，只是 reducer 函数不同而已。

useState 使用的 reducer 就是 `basicStateReducer`，它只处理两种情况：如果 action 是函数就调用函数，否则直接返回 action 作为新状态。而 useReducer 允许自定义 reducer，可以处理更复杂的状态逻辑。对于简单的状态管理，useState 更方便；对于复杂的状态逻辑（多个子值、依赖前一个状态等），useReducer 更合适。

### updateReducer：更新队列的处理核心

`updateReducer` 是处理状态更新的核心函数，它承担了合并更新队列、处理优先级、计算新状态等一系列复杂工作。在讲解之前，我们需要理解一个关键概念：`interleaved` 队列。

在并发模式下,渲染过程可能被中断。如果在渲染过程中又产生了新的更新，这些更新会先放到 `queue.interleaved` 队列中，而不是直接加入 `queue.pending`。等当前渲染结束后，React 会调用 `finishQueueingConcurrentUpdates` 将 interleaved 队列转移到 pending 队列。让我们先看这个函数：

```ts
// react-reconciler/src/ReactFiberConcurrentUpdates.old.js

function finishQueueingConcurrentUpdates(): void {
  const endIndex = concurrentQueuesIndex;
  concurrentQueuesIndex = 0;
  concurrentlyUpdatedLanes = NoLanes;

  let i = 0;
  while (i < endIndex) {
    // 从全局数组中取出 Fiber、queue、update、lane
    const fiber: Fiber = concurrentQueues[i];
    concurrentQueues[i++] = null;
    const queue: ConcurrentQueue = concurrentQueues[i];
    concurrentQueues[i++] = null;
    const update: ConcurrentUpdate = concurrentQueues[i];
    concurrentQueues[i++] = null;
    const lane: Lane = concurrentQueues[i];
    concurrentQueues[i++] = null;

    if (queue !== null && update !== null) {
      const pending = queue.pending;
      if (pending === null) {
        // 第一个更新，创建环形链表
        update.next = update;
      } else {
        // 插入到环形链表中
        update.next = pending.next;
        pending.next = update;
      }
      // 将 update 转移到 pending 队列
      queue.pending = update;
    }

    if (lane !== NoLane) {
      markUpdateLaneFromFiberToRoot(fiber, lane);
    }
  }
}
```

这个函数的作用是批量处理并发更新。在 `enqueueConcurrentHookUpdate` 中，Update 对象会先被加入到全局的 `concurrentQueues` 数组中（通过 `pushConcurrentUpdateQueue` 函数）。当渲染开始时，React 会调用 `finishQueueingConcurrentUpdates` 将这些 Update 从全局数组转移到各自的 `queue.pending` 中。

这种设计的好处是，在渲染过程中产生的更新不会立即影响当前的更新队列，而是等渲染结束后统一处理，避免了复杂的并发冲突问题。

现在让我们看 updateReducer 的完整实现：

```ts
function updateReducer<S, I, A>(
  reducer: (S, A) => S,
  initialArg: I,
  init?: (I) => S
): [S, Dispatch<A>] {
  // 1. 获取当前 Hook 对象
  const hook = updateWorkInProgressHook();
  const queue = hook.queue;

  queue.lastRenderedReducer = reducer;

  const current = currentHook;
  let baseQueue = current.baseQueue;

  // 2. 合并 pendingQueue 和 baseQueue
  const pendingQueue = queue.pending;
  if (pendingQueue !== null) {
    if (baseQueue !== null) {
      // 两个环形链表都存在，需要合并
      const baseFirst = baseQueue.next;
      const pendingFirst = pendingQueue.next;
      baseQueue.next = pendingFirst;
      pendingQueue.next = baseFirst;
    }
    current.baseQueue = baseQueue = pendingQueue;
    queue.pending = null;
  }

  // 3. 处理更新队列
  if (baseQueue !== null) {
    const first = baseQueue.next;
    let newState = current.baseState;
    let newBaseState = null;
    let newBaseQueueFirst = null;
    let newBaseQueueLast = null;
    let update = first;

    do {
      const updateLane = update.lane;

      // 检查优先级是否足够
      if (!isSubsetOfLanes(renderLanes, updateLane)) {
        // 优先级不够，跳过这个更新
        const clone = {
          lane: updateLane,
          action: update.action,
          hasEagerState: update.hasEagerState,
          eagerState: update.eagerState,
          next: null,
        };
        if (newBaseQueueLast === null) {
          newBaseQueueFirst = newBaseQueueLast = clone;
          newBaseState = newState;
        } else {
          newBaseQueueLast = newBaseQueueLast.next = clone;
        }
        // 标记 Fiber 有被跳过的更新
        currentlyRenderingFiber.lanes = mergeLanes(
          currentlyRenderingFiber.lanes,
          updateLane
        );
        markSkippedUpdateLanes(updateLane);
      } else {
        // 优先级足够，处理这个更新
        if (newBaseQueueLast !== null) {
          // 如果之前有被跳过的更新，当前更新也要克隆到 baseQueue
          const clone = {
            lane: NoLane, // 设置为 NoLane，下次一定会被处理
            action: update.action,
            hasEagerState: update.hasEagerState,
            eagerState: update.eagerState,
            next: null,
          };
          newBaseQueueLast = newBaseQueueLast.next = clone;
        }

        // 计算新状态
        if (update.hasEagerState) {
          // 已经提前计算过，直接使用
          newState = update.eagerState;
        } else {
          // 使用 reducer 计算新状态
          const action = update.action;
          newState = reducer(newState, action);
        }
      }
      update = update.next;
    } while (update !== null && update !== first);

    // 4. 更新 Hook 对象
    if (newBaseQueueLast === null) {
      newBaseState = newState;
    } else {
      newBaseQueueLast.next = newBaseQueueFirst;
    }

    // 标记状态已改变
    if (!is(newState, hook.memoizedState)) {
      markWorkInProgressReceivedUpdate();
    }

    hook.memoizedState = newState;
    hook.baseState = newBaseState;
    hook.baseQueue = newBaseQueueLast;
    queue.lastRenderedState = newState;
  }

  // 5. 处理 interleaved 队列（渲染过程中产生的新更新）
  const lastInterleaved = queue.interleaved;
  if (lastInterleaved !== null) {
    let interleaved = lastInterleaved;
    do {
      const interleavedLane = interleaved.lane;
      // 标记 Fiber 有待处理的 interleaved 更新
      currentlyRenderingFiber.lanes = mergeLanes(
        currentlyRenderingFiber.lanes,
        interleavedLane
      );
      markSkippedUpdateLanes(interleavedLane);
      interleaved = interleaved.next;
    } while (interleaved !== lastInterleaved);
  } else if (baseQueue === null) {
    // 队列已经清空，重置 lanes
    queue.lanes = NoLanes;
  }

  // 6. 返回新状态和 dispatch
  const dispatch = queue.dispatch;
  return [hook.memoizedState, dispatch];
}
```

整个函数的执行流程如下：

![20260110230904](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110230904.png)

这个流程展示了 updateReducer 如何处理更新队列。核心要点包括：首先从 current 树获取旧 Hook 并复制到 workInProgress 树，然后合并 `pendingQueue`（新更新）和 `baseQueue`（上次被跳过的更新）形成完整的更新链表。遍历每个 Update 时，根据优先级决定是立即处理还是跳过保存。处理更新时优先使用已经提前计算的 `eagerState`，否则调用 reducer 函数计算新状态。最后将计算结果保存到 Hook 对象中，返回新状态和 dispatch 函数供组件使用。

#### 队列合并过程的详细图示

在处理更新之前，需要先合并 `pendingQueue` 和 `baseQueue` 两个队列。让我们通过图示理解这个合并过程：

![20260110232528](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110232528.png)

从图中可以看到合并过程的四个阶段：

第一阶段：初始状态下，`hook` 通过 `queue.pending` 指向 `pendingQueue`（包含 update4、update3、update2、update1），`currentHook` 通过 `baseQueue` 指向 null，因为没有被跳过的更新。

第二阶段：当有低优先级更新被跳过时，这些更新会保存在 `baseQueue` 中。图中显示 `currentHook.baseQueue` 指向包含 update2 和 update1 的队列，而 `hook.queue.pending` 为 null。

第三阶段：新的更新继续产生，`hook.queue.pending` 又指向新的 `pendingQueue`（包含 update4、update3、update2、update1）。

第四阶段：合并操作将 `pendingQueue` 和 `baseQueue` 连接成一个完整的环形链表。通过断开两个环的一个连接点，然后交叉连接，最终形成包含所有更新的单一队列：update6、update5、update4、update3、update2、update1。这样就保证了更新按照正确的时间顺序被处理。

#### 遍历更新队列的详细过程

合并完成后，`updateReducer` 会遍历整个更新队列，依次处理每个 Update。让我们通过图示理解这个遍历过程：

![20260110232553](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260110232553.png)

遍历过程从 `baseQueue.next` 开始，它指向第一个 Update。使用 `do-while` 循环遍历整个环形链表，直到回到起点。在遍历过程中：

首先检查每个 Update 的优先级。如果优先级不够（通过 `isSubsetOfLanes` 判断），这个 Update 会被跳过，克隆后保存到新的 `baseQueue` 中，等待下次更高优先级的渲染时再处理。

如果优先级足够，就开始计算新状态。这里有个优化：检查 `update.hasEagerState` 标志。如果为 true，说明在 `dispatchSetState` 的 Eager State 优化阶段已经提前计算过了，直接使用 `update.eagerState` 即可。如果为 false，就从 update 对象中取出 action，调用 reducer 函数计算新状态。对于 useState，这里的 reducer 就是 `basicStateReducer`，它会判断 action 是值还是函数，然后返回对应的新状态。

遍历完成后，通过 `Object.is` 比较新旧状态。如果状态确实改变了，调用 `markWorkInProgressReceivedUpdate` 标记 Fiber 需要更新；如果状态相同，后续会进入 Bailout 策略，跳过子组件的渲染。

最后将计算出的 `newState` 挂载到 `hook.memoizedState`，重置 `baseState` 和 `baseQueue`，更新 `queue.lastRenderedState`（用于下次 Eager State 优化）。如果 baseQueue 为空（所有更新都已处理完毕），将 `queue.lanes` 重置为 NoLanes，表示当前没有待处理的更新。

### updateWorkInProgressHook：复用 Hook 对象

在 Update 阶段，每次调用 Hook 都需要获取对应的 Hook 对象。这个工作由 `updateWorkInProgressHook` 完成：

```ts
function updateWorkInProgressHook(): Hook {
  // 从 current tree 获取旧 Hook
  let nextCurrentHook: null | Hook;
  if (currentHook === null) {
    const current = currentlyRenderingFiber.alternate;
    nextCurrentHook = current !== null ? current.memoizedState : null;
  } else {
    nextCurrentHook = currentHook.next;
  }

  // 浅拷贝创建新 Hook
  const newHook: Hook = {
    memoizedState: nextCurrentHook.memoizedState,
    baseState: nextCurrentHook.baseState,
    baseQueue: nextCurrentHook.baseQueue,
    queue: nextCurrentHook.queue,
    next: null,
  };

  // 添加到新的 Hook 链表
  if (workInProgressHook === null) {
    currentlyRenderingFiber.memoizedState = workInProgressHook = newHook;
  } else {
    workInProgressHook = workInProgressHook.next = newHook;
  }

  currentHook = nextCurrentHook;
  return workInProgressHook;
}
```

这个函数体现了 React 的双缓冲机制。React 维护了两棵 Fiber 树：current 树（屏幕上显示的）和 workInProgress 树（正在构建的）。每次更新时，React 会基于 current 树构建新的 workInProgress 树，构建完成后再交换两棵树。

`updateWorkInProgressHook` 的逻辑很清晰：首先从 current 树中获取对应位置的旧 Hook。如果 `currentHook` 为 null，说明这是第一个 Hook，需要从 `fiber.alternate.memoizedState` 获取；否则直接使用 `currentHook.next`，沿着链表往下走。

然后创建一个新的 Hook 对象，将旧 Hook 的字段浅拷贝过来。注意这里是浅拷贝，像 `queue` 这样的对象是共享的，因为 `queue` 本身就是跨渲染周期共享的。

最后将新 Hook 加入到 workInProgress 树的 Hook 链表中。如果是第一个 Hook，就设置 `fiber.memoizedState` 指向它；否则就接在 `workInProgressHook` 后面，形成链表。

这种设计确保了每次渲染都会创建新的 Hook 对象，但同时又能访问到上一次渲染的状态和更新队列，从而正确地计算新状态。

## 批量更新机制

React 的批量更新（Batching）是一个重要的性能优化。在同一个事件处理函数中多次调用 setState，React 会将它们合并成一次重渲染。

### 批量更新的示例

```typescript
function Counter() {
  const [count, setCount] = useState(0);

  const handleClick = () => {
    setCount(count + 1); // update1
    setCount(count + 1); // update2
    setCount(count + 1); // update3
    // 只会触发一次重渲染
  };

  return <button onClick={handleClick}>{count}</button>;
}
```

在这个例子中，三次 `setCount` 调用会创建三个 Update 对象，加入同一个更新队列。React 只会调度一次 `scheduleUpdateOnFiber`，在下一次渲染时统一处理这三个更新。

但结果可能不符合预期：由于闭包捕获的是同一个 `count` 值（0），三次更新都是 `0 + 1 = 1`，最终 count 变为 1 而不是 3。

### 函数式更新

为了解决闭包问题，应该使用函数式更新：

```typescript
const handleClick = () => {
  setCount((prev) => prev + 1); // update1: 0 + 1 = 1
  setCount((prev) => prev + 1); // update2: 1 + 1 = 2
  setCount((prev) => prev + 1); // update3: 2 + 1 = 3
  // 最终 count = 3
};
```

使用函数式更新时，每个 update 的 action 是一个函数。在 `updateReducer` 中处理更新队列时，会依次调用这些函数：

```typescript
// 简化的处理逻辑
let newState = 0; // baseState

// 处理 update1
newState = update1.action(newState); // (0) => 0 + 1 = 1

// 处理 update2
newState = update2.action(newState); // (1) => 1 + 1 = 2

// 处理 update3
newState = update3.action(newState); // (2) => 2 + 1 = 3

// 最终 newState = 3
```

每个函数都接收上一次计算的结果作为参数，确保更新能够累积。

### React 18 的自动批量更新

在 React 18 之前，只有在事件处理函数中的更新会被批量处理。异步操作（setTimeout、Promise 等）中的更新不会批量：

```typescript
// React 17
const handleClick = () => {
  setTimeout(() => {
    setCount(count + 1); // 触发一次渲染
    setFlag(true); // 触发一次渲染
    // 总共两次渲染
  }, 1000);
};

// React 18
const handleClick = () => {
  setTimeout(() => {
    setCount(count + 1); // 加入批量队列
    setFlag(true); // 加入批量队列
    // 只触发一次渲染
  }, 1000);
};
```

React 18 引入了自动批量更新（Automatic Batching），无论在哪里调用 setState，都会自动批量处理。这是通过新的并发特性实现的，内部使用了微任务队列来延迟渲染。

### 批量更新的源码实现

批量更新的核心机制在 `scheduleUpdateOnFiber` 和 `ensureRootIsScheduled` 这两个函数中。当多次调用 setState 时，它们会确保只调度一次渲染。

```ts
// react-reconciler/src/ReactFiberWorkLoop.old.js

function scheduleUpdateOnFiber(
  root: FiberRoot,
  fiber: Fiber,
  lane: Lane,
  eventTime: number
): FiberRoot | null {
  // 1. 检查是否嵌套更新过多
  checkForNestedUpdates();

  // 2. 标记从当前 Fiber 到根节点的更新 lane
  markUpdateLaneFromFiberToRoot(fiber, lane);

  // 3. 标记根节点有待处理的更新
  markRootUpdated(root, lane, eventTime);

  // 4. 确保根节点被调度（核心）
  ensureRootIsScheduled(root, eventTime);

  return root;
}
```

关键在于 `ensureRootIsScheduled` 函数，它会检查是否已经有调度任务：

```ts
function ensureRootIsScheduled(root: FiberRoot, currentTime: number): void {
  const existingCallbackNode = root.callbackNode;

  // 1. 标记饥饿的 lanes（等待太久的低优先级更新）
  markStarvedLanesAsExpired(root, currentTime);

  // 2. 获取下一个要处理的 lanes
  const nextLanes = getNextLanes(
    root,
    root === workInProgressRoot ? workInProgressRootRenderLanes : NoLanes
  );

  // 3. 如果没有待处理的更新，取消现有的调度
  if (nextLanes === NoLanes) {
    if (existingCallbackNode !== null) {
      cancelCallback(existingCallbackNode);
    }
    root.callbackNode = null;
    root.callbackPriority = NoLane;
    return;
  }

  // 4. 获取新的优先级
  const newCallbackPriority = getHighestPriorityLane(nextLanes);
  const existingCallbackPriority = root.callbackPriority;

  // 5. 如果优先级相同，复用现有的调度任务（批量更新的关键）
  if (existingCallbackPriority === newCallbackPriority) {
    // 优先级相同，不需要重新调度
    return;
  }

  // 6. 优先级不同，取消旧的调度，创建新的调度
  if (existingCallbackNode !== null) {
    cancelCallback(existingCallbackNode);
  }

  // 7. 调度新的任务
  let newCallbackNode;
  if (newCallbackPriority === SyncLane) {
    // 同步更新，立即执行
    scheduleSyncCallback(performSyncWorkOnRoot.bind(null, root));
    newCallbackNode = null;
  } else {
    // 并发更新，根据优先级调度
    const schedulerPriorityLevel = lanesToEventPriority(newCallbackPriority);
    newCallbackNode = scheduleCallback(
      schedulerPriorityLevel,
      performConcurrentWorkOnRoot.bind(null, root)
    );
  }

  root.callbackNode = newCallbackNode;
  root.callbackPriority = newCallbackPriority;
}
```

批量更新的关键就在第 5 步：当多次调用 setState 时，每次都会调用 `scheduleUpdateOnFiber`，进而调用 `ensureRootIsScheduled`。但是如果发现 `existingCallbackPriority === newCallbackPriority`（优先级相同），就会直接返回，不创建新的调度任务。这样多个更新就被合并到同一个调度任务中，只会触发一次渲染。

React 18 的自动批量更新扩展了这个机制。在 React 17 中，只有在事件处理函数的执行上下文中才会批量，因为 React 会在事件处理函数执行前设置批量更新的标志。但在 React 18 中，所有更新都默认通过并发模式的调度器处理，即使在异步回调中，多个连续的 setState 调用也会因为优先级相同而被合并到一次渲染中。

## 总结

Mount 阶段通过 `mountState` 创建 Hook 对象，初始化状态和更新队列，创建 dispatch 函数（通过 bind 绑定 fiber 和 queue）。Update 阶段通过 `updateState` 调用 `updateReducer`，处理更新队列并计算新状态，支持优先级调度和跳过低优先级更新。

调用 setState 触发 `dispatchSetState`，创建 Update 对象加入环形链表，进行 Eager State 优化（新旧状态相同则跳过更新），最后调度重新渲染。多次 setState 会形成 Update 链表，React 在下次渲染时统一处理，实现批量更新。

useState 在 render 阶段就完成状态计算，不涉及 commit 阶段操作。useEffect 在 render 阶段只创建 Effect 对象和标记，真正执行延迟到 commit 阶段。useState 使用 Update 队列和优先级系统，useEffect 使用 Effect 链表和同步异步区分。

React 18 引入自动批量更新，无论在事件处理、异步操作还是 Promise 中调用 setState，都会自动批量处理。优先级系统让高优先级更新（用户输入）能打断低优先级更新（数据加载），结合 startTransition 实现流畅的用户体验。useState 本质是 useReducer 的特例，使用 `basicStateReducer` 处理值更新和函数式更新。

最后通过一个流程图来表示 useState 的执行流程：

![20260115224012](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115224012.png)


## 学习导航

- 上一篇：[17. useEffect 源码解析](17-useEffect-源码解析.md)
- 下一篇：[19-01. useMemo 源码解析](19-01-useMemo源码解析.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
