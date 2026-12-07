---
title: "useTransition 源码详解"
description: "React 源码系列第 23 篇：useTransition 源码详解。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/23. useTransition 源码详解.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useTransition 源码详解

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

<MechanismDiagram id="react-update-render-commit" title="React 更新：队列、Fiber 渲染与提交" />

**读图：** 状态 setter 请求更新并排入队列，调度后逐步处理渲染工作。需要让出时，在工作单元边界交回宿主，之后按优先级继续或重新计算；完成的候选树才进入 commit。虚线表示可重入渲染，不是从任意 JavaScript 指令强行抢占。一次被放弃的 render 不应执行网络写入等外部副作用。

> **来源说明**：本页整理自用户提供的本地资料「23. useTransition 源码详解.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

useTransition 是 React 18 引入的一个 Hook，用于标记非紧急的状态更新，让 React 在更新时保持 UI 的响应性。它返回一个布尔值 isPending 和一个 startTransition 函数，isPending 表示是否有 transition 更新正在进行，startTransition 用于将状态更新标记为 transition 更新。

在 React 应用中，某些状态更新可能触发大量的重新渲染，导致 UI 卡顿。useTransition 允许开发者将非紧急的更新标记为 transition，让 React 优先处理紧急更新（如用户输入），延迟处理非紧急更新（如搜索结果）。这样可以在保持 UI 响应性的同时，处理非紧急的更新任务。

基本使用示例：

```tsx
import { useTransition, useState } from "react";

function SearchResults() {
  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);

  function handleChange(e) {
    // 紧急更新：立即更新输入框
    setQuery(e.target.value);

    // 非紧急更新：标记为 transition
    startTransition(() => {
      setResults(expensiveSearch(e.target.value));
    });
  }

  return (
    <div>
      <input value={query} onChange={handleChange} />
      {isPending && <div>Searching...</div>}
      <ResultsList results={results} />
    </div>
  );
}
```

用户输入时，输入框立即更新（紧急更新），搜索结果通过 startTransition 标记为非紧急更新，React 会优先处理输入框更新，在浏览器空闲时再处理搜索结果更新。isPending 可以用来显示加载状态，提升用户体验。

## 源码实现

useTransition 的实现基于 useState，它创建一个 isPending 状态来跟踪 transition 的进行状态，并返回一个 startTransition 函数用于启动 transition。

### mountTransition

mount 阶段在组件首次渲染时执行，负责初始化 transition 相关的状态和函数，创建 isPending 状态和稳定的 start 函数。

```ts
function mountTransition(): [
  boolean,
  (callback: () => void, options?: StartTransitionOptions) => void
] {
  const [isPending, setPending] = mountState(false);
  // The `start` method never changes.
  const start = startTransition.bind(null, setPending);
  const hook = mountWorkInProgressHook();
  hook.memoizedState = start;
  return [isPending, start];
}
```

mount 阶段在组件首次渲染时执行，主要负责初始化 transition 相关的状态和函数。执行流程如下：

![20260114101310](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260114101310.png)

从流程图可以看出，mount 阶段首先调用 `mountState(false)` 创建 isPending 状态，初始值为 `false`。然后使用 `Function.prototype.bind` 将全局的 `startTransition` 函数与 `setPending` 绑定，创建一个新的 `start` 函数，这个函数在组件的整个生命周期中保持引用稳定。接着调用 `mountWorkInProgressHook()` 获取当前工作中的 Hook 对象，将 `start` 函数保存到 `hook.memoizedState` 中，供后续的 update 阶段复用。最后返回 `[isPending, start]` 数组，格式与 React 其他 Hook（如 `useState`）保持一致。

### update 阶段：更新渲染

update 阶段在组件更新渲染时执行，与 mount 阶段不同，它会复用 mount 阶段创建的资源，特别是复用在 mount 阶段保存的 start 函数，确保引用稳定性。

```ts
function updateTransition(): [
  boolean,
  (callback: () => void, options?: StartTransitionOptions) => void
] {
  const [isPending] = updateState(false);
  const hook = updateWorkInProgressHook();
  const start = hook.memoizedState;
  return [isPending, start];
}
```

update 阶段在组件更新渲染时执行，与 mount 阶段相比，主要区别在于复用了 mount 阶段创建的资源，而不是重新创建。执行流程如下：

![20260114101648](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260114101648.png)

从流程图可以看出，update 阶段首先调用 `updateState(false)` 更新 isPending 状态，会复用之前的 Hook 对象和状态值，只有在状态实际改变时才会触发重新渲染。然后调用 `updateWorkInProgressHook()` 获取当前工作中的 Hook 对象，这个对象与 mount 阶段创建的是同一个（通过 Fiber 的 Hook 链表维护）。接着从 `hook.memoizedState` 中取出 mount 阶段保存的 `start` 函数，这个函数在 mount 阶段创建后引用就固定了，不会因为重新渲染而改变，确保了引用稳定性。最后返回 `[isPending, start]` 数组，其中 `isPending` 是当前的状态值（可能因为 transition 的开始和结束而改变），`start` 是复用的启动函数（引用与 mount 阶段相同）。

与 mount 阶段的关键区别在于：mount 阶段需要创建并保存 `start` 函数，而 update 阶段只需要从 Hook 对象中取出之前保存的函数即可，这样既保证了引用稳定性，又避免了重复创建函数的开销。

### rerender 阶段：渲染阶段更新

rerender 阶段用于处理在渲染过程中（render phase）触发的状态更新，这种情况发生在组件的渲染函数执行期间又触发了状态更新。

```ts
function rerenderTransition(): [
  boolean,
  (callback: () => void, options?: StartTransitionOptions) => void
] {
  const [isPending] = rerenderState(false);
  const hook = updateWorkInProgressHook();
  const start = hook.memoizedState;
  return [isPending, start];
}
```

rerender 阶段用于处理在渲染过程中（render phase）触发的状态更新，这种情况通常发生在组件的渲染函数执行期间又触发了状态更新。执行流程如下：

![20260114101714](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260114101714.png)

从流程图可以看出，rerender 阶段首先调用 `rerenderState(false)` 来处理渲染阶段的状态更新。与 `updateState` 不同，`rerenderState` 专门处理在渲染过程中触发的状态更新，这些更新会在当前渲染完成后立即应用，而不是等到下一次渲染周期。然后调用 `updateWorkInProgressHook()` 获取当前工作中的 Hook 对象，从 `hook.memoizedState` 中取出 mount 阶段保存的 `start` 函数，确保引用稳定性。最后返回 `[isPending, start]` 数组，格式与 mount 和 update 阶段保持一致。

rerender 阶段与 update 阶段的主要区别在于状态更新的处理方式：update 阶段处理的是正常的更新渲染（commit 后的更新），而 rerender 阶段处理的是渲染过程中的同步更新，这种更新会触发 React 重新执行渲染函数。

### startTransition：核心逻辑

startTransition 是 useTransition 的核心函数，负责启动一个 transition 更新：

```ts
function startTransition(setPending, callback, options) {
  // 保存当前优先级
  const previousPriority = getCurrentUpdatePriority();
  // 设置较低的优先级
  setCurrentUpdatePriority(
    higherEventPriority(previousPriority, ContinuousEventPriority)
  );

  // 设置 isPending 为 true
  setPending(true);

  // 保存之前的 transition 配置并创建新的配置
  const prevTransition = ReactCurrentBatchConfig.transition;
  ReactCurrentBatchConfig.transition = {};
  const currentTransition = ReactCurrentBatchConfig.transition;

  if (enableTransitionTracing) {
    if (options !== undefined && options.name !== undefined) {
      ReactCurrentBatchConfig.transition.name = options.name;
      ReactCurrentBatchConfig.transition.startTime = now();
    }
  }

  try {
    // 设置 isPending 为 false
    setPending(false);
    // 执行用户 callback，其中的状态更新会被标记为 transition
    callback();
  } finally {
    // 恢复优先级和配置
    setCurrentUpdatePriority(previousPriority);
    ReactCurrentBatchConfig.transition = prevTransition;
  }
}
```

`startTransition` 是 useTransition 的核心函数，负责启动一个 transition 更新。它的执行流程可以分为三个阶段：准备阶段、执行阶段和清理阶段。

![20260114101737](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260114101737.png)

从流程图可以看出，startTransition 的执行分为三个主要阶段：准备阶段负责保存优先级、设置低优先级、创建 transition 配置；执行阶段在 try 块中执行用户 callback，并将其中的状态更新标记为 transition 更新；清理阶段在 finally 块中恢复优先级和配置，确保无论 callback 是否抛出错误都能正确清理资源。这种三段式设计确保了 transition 更新的正确性和一致性。

## 优先级系统与 Transition Lane

useTransition 的核心机制是通过优先级系统实现的。React 使用 Lane 模型来管理不同的更新优先级，transition 更新使用特殊的 Transition Lane。

### Transition Lane 的分配

React 为 transition 更新提供了 16 个 Transition Lane，每个 lane 代表一个独立的优先级：

```ts
const TransitionLanes: Lanes = 0b0000000001111111111111111000000;
const TransitionLane1: Lane = 0b0000000000000000000000001000000;
const TransitionLane2: Lane = 0b0000000000000000000000010000000;
// ... TransitionLane3 到 TransitionLane16
```

当调用 startTransition 时，React 会通过 `claimNextTransitionLane()` 分配一个可用的 Transition Lane。分配规则是从最右边的 lane 开始，依次向左分配，当所有 16 个 lane 都被使用后，会从头开始循环分配。这意味着随着 transition 调用次数增加，优先级会逐步降低，直到重新进入循环。

### 优先级比较

Transition Lane 的优先级低于大多数事件优先级（如用户输入、点击等），但高于 Idle Lane。这确保了 transition 更新不会阻塞紧急更新，同时也不会被无限期延迟。

![20260114101245](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260114101245.png)

从流程图可以看出，当调用 startTransition 时，React 会设置较低的优先级，然后执行 callback。callback 中的状态更新会通过 requestUpdateLane 获取优先级，如果检测到有 transition 配置，就会分配一个 Transition Lane。这个更新会被加入队列并调度，但不会阻塞紧急更新。最后恢复优先级并设置 isPending 为 false。

## 与 useState 的关系

useTransition 的实现基于 useState，它使用 useState 来管理 isPending 状态。两者的关系如下：

```ts
// useTransition 的简化实现
function useTransition() {
  const [isPending, setPending] = useState(false);
  const start = useCallback((callback) => {
    setPending(true);
    startTransition(setPending, callback);
    // startTransition 内部会设置 isPending = false
  }, []);
  return [isPending, start];
}
```

关键区别在于：useState 返回的状态更新是同步的，会立即触发重新渲染。useTransition 返回的 start 函数会将更新标记为 transition，使用较低的优先级，不会阻塞紧急更新。isPending 状态用于跟踪 transition 的进行状态，可以在 UI 中显示加载状态。实际上，useTransition 可以看作是对 useState 的增强，它提供了优先级控制和状态跟踪的能力，让开发者能够更好地管理非紧急更新。

transition 更新的执行时机与普通更新不同。普通更新会立即调度并执行，而 transition 更新会被延迟到浏览器空闲时执行，或者当没有更高优先级的更新时执行。

![20260114101000](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260114101000.png)

从流程图可以看出，当状态更新触发时，React 会根据优先级将更新加入不同的队列。高优先级更新（如用户输入）会立即处理并渲染，低优先级更新（transition 更新）会等待高优先级更新完成后再处理。当浏览器空闲时，React 会处理低优先级更新，更新 isPending 状态，完成渲染。

## 总结

useTransition 是 React 18 引入的用于标记非紧急更新的 Hook，它通过优先级系统让 React 优先处理紧急更新，延迟处理非紧急更新，从而保持 UI 的响应性。它返回一个 isPending 状态和一个 startTransition 函数，isPending 表示是否有 transition 更新正在进行，startTransition 用于将状态更新标记为 transition。

源码实现基于 useState，mount 阶段创建 isPending 状态和 start 函数，update 和 rerender 阶段复用 start 函数。核心函数 startTransition 会保存当前优先级，设置较低的优先级，创建 transition 配置，执行 callback，然后恢复优先级。callback 中的所有状态更新都会使用 Transition Lane，优先级低于大多数事件优先级。执行时机与普通更新不同，transition 更新会被延迟到浏览器空闲时执行，或者当没有更高优先级的更新时执行，这确保了紧急更新不会被阻塞，同时非紧急更新也能得到处理。


## 学习导航

- 上一篇：[22. useImperativeHandle 源码详解](22-useImperativeHandle-源码详解.md)
- 下一篇：[24. Suspense 源码详解](24-Suspense-源码详解.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
