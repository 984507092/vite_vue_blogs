---
title: "React 任务优先级"
description: "React 源码系列第 4 篇：React 任务优先级。保留来源正文，主要对应 React 18 内部实现。"
stage: "03-源码起步"
source: "D:/个人资料-lsa/React 源码/4. React 任务优先级.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# React 任务优先级

<MechanismDiagram id="react-scheduler-two-heaps" title="React18调度：延迟队列与可执行队列" />

**读图：** 左列从更新 lanes 的选择与根调度进入 Scheduler 任务，映射后的调度优先级不是把 lane 位图原样塞进堆。右列 timerQueue 按 startTime 管理未到时任务，到期后移入按 expirationTime 排序的 taskQueue。执行循环在适用时检查让出条件，返回 continuation 可表示仍有后续工作。让出只发生在实现安排的检查点，不能抢占任意正在执行的 JavaScript；过期任务也有不同处理路径。

> **来源说明**：本页整理自用户提供的本地资料「4. React 任务优先级.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

React 的优先级管理是其 Fiber 架构中的核心机制，支持可中断渲染、时间切片和异步渲染（如 Suspense）。它允许 React 根据任务优先级灵活调度，确保用户输入等高优先级任务能快速响应，从而提升界面流畅性。

在多个任务并发执行时，如果高优先级任务插入，会中断当前低优先级任务，优先执行更紧急的操作，这种行为称为任务插队。若高优先级任务持续不断地插入，低优先级任务就可能长时间无法执行，造成任务饥饿，我们稍后会探讨如何解决这一问题。

例如用户进行搜索、点击、滚动等操作时，应优先响应这些高优先级任务，避免界面卡顿；而动画渲染、数据预加载等则可归为低优先级任务，延后执行。通过优先级划分和调度，React 实现了良好的用户体验。

## 优先级分类

在 React 内部优先级管理根据用途可分为三类，每类负责不同层面的调度控制。

Lane 优先级（Fiber 层）用于标记组件更新的优先级，指导 Fiber 的调度顺序。主要包括 `SyncLane`（同步执行如用户输入）、`InputContinuousLane`（输入连续性更新如拖动）、`DefaultLane`（默认更新常规状态变更）、`TransitionLane`（过渡更新用于异步渲染如 Suspense）、`IdleLane`（空闲时执行的低优先级任务）。

React 事件优先级用于区分用户事件的紧急程度。主要包括 `Discrete Events`（离散事件如点击、按键需立即响应）、`Continuous Events`（连续事件如滚动、鼠标移动需流畅处理）、`Default Events`（默认事件优先级较低的状态更新）。

Scheduler 优先级由 React 的调度器（scheduler）用于协调任务的执行顺序。主要包括 `Immediate Priority`（立即执行最高优先级）、`User Blocking Priority`（用户阻塞级需尽快完成以保持交互流畅）、`Normal Priority`（正常任务允许轻微延迟）、`Low Priority`（低优先级可显著延迟）、`Idle Priority`（仅在空闲时执行）。

React 的优先级调度依赖于 scheduler 调度器和 Fiber 架构：调度器负责任务的调度与执行，Fiber 则表示组件树的更新单元，共同协作实现响应式更新与性能优化。

三种优先级类型的关系如下图所示：

![20260116092034](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116092034.png)

## lane 优先级

在 React 中 lane 是用来标识更新优先级的位掩码，它可以在频繁运算的时候占用内存少计算速度快。每个 lane 代表一种优先级级别，React 可以同时处理多个 lane，通过这种方式来管理不同优先级的任务。

回想一下我们学校的操场，是不是分为了多个跑道，跑道越往内距离越近。lane 模型借助了这个概念，将其分为了 31 个赛道，其中位数越少的赛道也就是 1 越往右的赛道有优先级就越高，某些相邻的赛道拥有相同的优先级称为赛道组。

在 React 18 版本中有 31 种 lane，如下代码所示：

```js
export const TotalLanes = 31;

export const NoLanes: Lanes = 0b0000000000000000000000000000000;
export const NoLane: Lane = 0b0000000000000000000000000000000;

export const SyncLane: Lane = 0b0000000000000000000000000000001;

export const InputContinuousHydrationLane: Lane = 0b0000000000000000000000000000010;
export const InputContinuousLane: Lane = 0b0000000000000000000000000000100;

export const DefaultHydrationLane: Lane = 0b0000000000000000000000000001000;
export const DefaultLane: Lane = 0b0000000000000000000000000010000;

const TransitionHydrationLane: Lane = 0b0000000000000000000000000100000;

const TransitionLanes: Lanes = 0b0000000001111111111111111000000;

const TransitionLane1: Lane = 0b0000000000000000000000001000000;
const TransitionLane2: Lane = 0b0000000000000000000000010000000;
const TransitionLane3: Lane = 0b0000000000000000000000100000000;
const TransitionLane4: Lane = 0b0000000000000000000001000000000;
const TransitionLane5: Lane = 0b0000000000000000000010000000000;
const TransitionLane6: Lane = 0b0000000000000000000100000000000;
const TransitionLane7: Lane = 0b0000000000000000001000000000000;
const TransitionLane8: Lane = 0b0000000000000000010000000000000;
const TransitionLane9: Lane = 0b0000000000000000100000000000000;
const TransitionLane10: Lane = 0b0000000000000001000000000000000;
const TransitionLane11: Lane = 0b0000000000000010000000000000000;
const TransitionLane12: Lane = 0b0000000000000100000000000000000;
const TransitionLane13: Lane = 0b0000000000001000000000000000000;
const TransitionLane14: Lane = 0b0000000000010000000000000000000;
const TransitionLane15: Lane = 0b0000000000100000000000000000000;
const TransitionLane16: Lane = 0b0000000001000000000000000000000;

const RetryLanes: Lanes = 0b0000111110000000000000000000000;
const RetryLane1: Lane = 0b0000000010000000000000000000000;
const RetryLane2: Lane = 0b0000000100000000000000000000000;
const RetryLane3: Lane = 0b0000001000000000000000000000000;
const RetryLane4: Lane = 0b0000010000000000000000000000000;
const RetryLane5: Lane = 0b0000100000000000000000000000000;

export const SomeRetryLane: Lane = RetryLane1;

export const SelectiveHydrationLane: Lane = 0b0001000000000000000000000000000;

const NonIdleLanes: Lanes = 0b0001111111111111111111111111111;

export const IdleHydrationLane: Lane = 0b0010000000000000000000000000000;
export const IdleLane: Lane = 0b0100000000000000000000000000000;

export const OffscreenLane: Lane = 0b1000000000000000000000000000000;
```

如果把所有的 lane 从低位到高位排列到一块，我们就能看到这些数字会从低位到高位依次出现在对应的位置上。

我们来特别关注一下上面优先级中的过渡优先级：

```js
const TransitionLanes: Lanes = /*                       */ 0b0000000001111111111111111000000;
```

过渡优先级分配规则是：分配优先级时会从过渡优先级的最右边开始分配，后续产生的任务则会依次向左移动一位，直到最后一个位置被分配后后面的任务会从最右边第一个位置再开始做分配。

当前产生了一个任务 1，那么会分配过渡优先级的最右边第一个位置：

```js
TransitionLane1 = 0b0000000000000000000000001000000;
```

现在又产生了任务 2，那么则从第一个位置向左移动一位：

```js
TransitionLane2 = 0b0000000000000000000000010000000;
```

后续产生的任务则会依次向左移动一位，过渡优先级共有 16 位：

```js
TransitionLanes = 0b0000000001111111111111111000000;
```

在复杂的 React 应用中可能同时存在多个过渡任务，这些任务可能属于不同的优先级。通过合并多个 TransitionLane React 调度器可以灵活地处理这些任务，而不需要分别调度每个优先级的任务。合并优先级 lane 可以减少调度器的开销，调度器可以一次性检查多个优先级的任务，避免了多次遍历任务队列从而提高性能。

过渡优先级的分配流程如下图所示：

![20260116092101](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116092101.png)

假设我们有以下几个过渡优先级 lane：

```js
const TransitionLane1 = 0b0000000000000000000000000010000;
const TransitionLane2 = 0b0000000000000000000000000100000;
const TransitionLane3 = 0b0000000000000000000000001000000;
const TransitionLane4 = 0b0000000000000000000000010000000;
```

每个位表示一个独立的优先级 lane。通过按位或（OR）操作可以将多个优先级 lane 合并在一起：

```js
const combinedTransitionLanes = TransitionLane1 | TransitionLane2;
```

combinedTransitionLanes 的值是 `0b0000000000000000000000000110000`，表示同时包含 TransitionLane1 和 TransitionLane2。

除此之外我们可以通过按位与（AND）操作来判断某个任务是否属于某个优先级 lane，并通过按位与非（AND NOT）操作来删除某个优先级 lane：

```js
const TransitionLanes = 0b0000000001111111111111111000000;

// 判断某个任务是否属于任务组
const isInTransitionLanes1 = (TransitionLanes & TransitionLane1) !== 0;
const isInTransitionLanes2 = (TransitionLanes & TransitionLane2) !== 0;

// 删除某个过渡任务
const removedTransitionLane1 = TransitionLanes & ~TransitionLane1;
const removedTransitionLane2 = TransitionLanes & ~TransitionLane2;
```

lane 的基本运算就是一些基础的集合运算，主要有以下这些函数：

```js
function pickArbitraryLaneIndex(lanes: Lanes) {
  return 31 - clz32(lanes);
}

function laneToIndex(lane: Lane) {
  return pickArbitraryLaneIndex(lane);
}

export function includesSomeLane(a: Lanes | Lane, b: Lanes | Lane) {
  return (a & b) !== NoLanes;
}

export function isSubsetOfLanes(set: Lanes, subset: Lanes | Lane) {
  return (set & subset) === subset;
}

export function mergeLanes(a: Lanes | Lane, b: Lanes | Lane): Lanes {
  return a | b;
}

export function removeLanes(set: Lanes, subset: Lanes | Lane): Lanes {
  return set & ~subset;
}

export function intersectLanes(a: Lanes | Lane, b: Lanes | Lane): Lanes {
  return a & b;
}
```

这些函数分别用于获取 lane 索引、判断交集、判断子集关系、合并 lanes、移除 lanes 和求交集。通过这些基础运算 React 可以高效地管理和操作不同优先级的任务。

## React 事件优先级

React 事件优先级（Event Priorities）是 React 调度机制的一部分，用于管理和协调用户事件的处理顺序。通过为不同类型的事件分配不同的优先级 React 可以确保关键事件得到及时处理，而低优先级的事件可以在不影响用户体验的情况下延迟处理。

React 事件优先级主要分为以下几类：Discrete Events（离散事件）是立即响应的用户交互事件例如点击、按键，这些事件需要快速响应不能被延迟处理。Continuous Events（连续事件）是需要持续响应的事件例如滚动、拖动，这些事件可以被分段处理确保流畅的用户体验。Default Events（默认事件）是常规优先级的事件不需要立即响应，例如数据加载、页面渲染。Idle Events（空闲事件）是仅在浏览器空闲时执行的事件，例如后台数据同步。

下面是 React 事件优先级的核心源码实现：

```js
export const DiscreteEventPriority: EventPriority = SyncLane;
export const ContinuousEventPriority: EventPriority = InputContinuousLane;
export const DefaultEventPriority: EventPriority = DefaultLane;
export const IdleEventPriority: EventPriority = IdleLane;
```

## Schedule 优先级

React 的调度机制使用了一种称为"优先级 lane"的机制来管理任务的优先级。Schedule 调度器会根据不同的优先级来决定任务的执行顺序和时间。

在 React Scheduler 中有六种主要的优先级类型，每种类型对应一个整数值：NoPriority (0) 表示无优先级不需要立即执行的任务，ImmediatePriority (1) 表示立即优先级必须立即执行的任务不能被打断，UserBlockingPriority (2) 表示用户阻塞优先级需要快速响应但可以被更高优先级任务打断的任务，NormalPriority (3) 表示正常优先级一般的任务可以被更高优先级的任务打断，LowPriority (4) 表示低优先级不紧急的任务可以在空闲时间处理，IdlePriority (5) 表示空闲优先级仅在浏览器空闲时执行的任务。这些优先级用于 React 调度器决定哪些任务应该首先执行，哪些任务可以延迟执行。

下面是 Scheduler 优先级的核心源码实现：

```js
export const NoPriority = 0;
export const ImmediatePriority = 1;
export const UserBlockingPriority = 2;
export const NormalPriority = 3;
export const LowPriority = 4;
export const IdlePriority = 5;
```

## 优先级转换关系

在整个 React 应用当中有四种优先级：事件优先级按照用户事件的交互紧急程度划分的优先级，更新优先级是事件导致 React 产生的更新对象 update 的优先级，任务优先级是产生更新对象之后 React 去执行一个更新任务这个任务所持有的优先级，调度优先级是 Schedule 依据 React 更新任务生成一个调度任务这个调度任务所持有的优先级。前三者属于 React 的优先级机制，第四个属于 Scheduler 的优先级机制，Scheduler 内部有自己的优先级机制虽然与 React 有所区别但等级的划分基本一致。

Lane 优先级转换为 React 事件优先级如下代码所示：

```js
export function lanesToEventPriority(lanes: Lanes): EventPriority {
  const lane = getHighestPriorityLane(lanes);
  if (!isHigherEventPriority(DiscreteEventPriority, lane)) {
    return DiscreteEventPriority;
  }
  if (!isHigherEventPriority(ContinuousEventPriority, lane)) {
    return ContinuousEventPriority;
  }
  if (includesNonIdleWork(lane)) {
    return DefaultEventPriority;
  }
  return IdleEventPriority;
}
```

这个函数首先获取 lanes 中的最高优先级 lane，然后依次判断是否高于离散事件优先级、连续事件优先级，如果都不是则判断是否包含非空闲工作，最后返回对应的事件优先级。

React 事件优先级转换为 Scheduler 优先级主要在 `ensureRootIsScheduled` 函数中完成。`lanesToEventPriority` 函数先将 lane 的优先级转换为 React 事件的优先级，然后再根据 React 事件的优先级转换为 Scheduler 的优先级。

优先级转换的完整流程如下图所示：

![20260116092126](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116092126.png)

React 事件优先级转换为 Scheduler 优先级的源码实现如下：

![20240714204233](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240714204233.png)

优先级转换的完整关系图如下：

![20250729215723](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250729215723.png)

## 总结

通过本文的学习我们应该对 React 的任务优先级有一个简单的了解了，以及 lane 模型采用位运算的方式取代了之前的 expirationTime 模型，减少了内存的占用，而从运算的性能来看按位运算肯定是高效于普通的算术运算。

正是通过优先级的灵活运用 React 实现了可中断渲染、时间切片（time slicing）、异步渲染（suspense）等特性。更多的优势将会从后面的内容中更好地体现出来。虽然本篇文章内容结束了但是任务优先级这里还远远没有结束，这里还涉及了 schedule 调度引起的饥饿问题，还有 lane 模型的生命周期，这些都将会从后面的内容或者单独一篇的内容提炼出来。


## 学习导航

- 上一篇：[3. 通过 Babel 了解 JSX 构成](03-通过-Babel-了解-JSX-构成.md)
- 下一篇：[5. createRoot](05-createRoot.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
