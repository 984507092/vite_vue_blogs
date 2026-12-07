---
title: "useRef 源码解析"
description: "React 源码系列第 20 篇：useRef 源码解析。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/20. useRef 源码解析.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useRef 源码解析

<MechanismDiagram id="react-hook-slots-state-queue" title="Hook：稳定调用槽位与状态更新队列" />

**读图：** 左列表示挂载时按调用次序建立 Hook 记录，更新时按相同次序复用；若条件分支跳过一个普通 Hook，后面的调用会对不上原来的记录。右列以状态 Hook 为例，dispatch 把更新加入对应队列并请求调度，下次渲染按选定优先级计算新状态。这里并非每种 Hook 都有相同的状态队列；ref保存对象、effect保存副作用描述，必须区分其负载。当前正在执行的函数仍读取本轮快照。

> **来源说明**：本页整理自用户提供的本地资料「20. useRef 源码解析.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

useRef 是 React 提供的一个 Hook，用于在函数组件中创建一个持久的引用。它返回一个包含 `current` 属性的对象，这个对象在组件的整个生命周期内保持不变。通过读取和修改 `current` 属性来存储和访问任意值，修改 ref 不会触发组件重新渲染。

## 加载阶段处理

在函数组件加载时，React 会通过 `renderWithHooks` 函数根据当前的渲染阶段选择对应的 Dispatcher，从而决定调用哪个版本的 Hook 实现。

### HooksDispatcherOnMount：首次加载

在组件首次渲染时，React 会使用 `HooksDispatcherOnMount` 对象，这个对象将 `useRef` 映射到 `mountRef` 函数：

```ts
const HooksDispatcherOnMount: Dispatcher = {
  useRef: mountRef,
};
```

当组件第一次调用 `useRef` 时，实际上会通过这个 dispatcher 对象调用 `mountRef` 函数。这个函数负责创建 Hook 对象、创建 ref 对象，并将 ref 对象缓存到 `hook.memoizedState` 中。

### HooksDispatcherOnUpdate：更新阶段

在组件更新渲染时，React 会切换到 `HooksDispatcherOnUpdate` 对象：

```ts
const HooksDispatcherOnUpdate: Dispatcher = {
  useRef: updateRef,
};
```

当组件再次调用 `useRef` 时，会通过这个 dispatcher 调用 `updateRef` 函数。这个函数负责获取已有的 Hook 对象，直接返回之前缓存的 ref 对象，不会创建新的 ref 对象。

### Dispatcher 切换机制

React 在 `renderWithHooks` 函数中通过 `ReactCurrentDispatcher.current` 来控制当前使用哪个 dispatcher。在组件首次渲染时设置为 `HooksDispatcherOnMount`，在更新渲染时设置为 `HooksDispatcherOnUpdate`。这种设计让 React 可以在不同阶段使用不同的 Hook 实现，同时对开发者透明，开发者只需要调用 `useRef`，React 会自动调用正确的实现函数。

## mountRef：首次渲染

当 dispatcher 选择 `mountRef` 时，这个函数会被调用。它的核心逻辑非常简单：创建 Hook 对象，创建一个包含 `current` 属性的 ref 对象，将 ref 对象存储到 `hook.memoizedState`，返回 ref 对象。

```ts
function mountRef<T>(initialValue: T): { current: T } {
  // 1. 创建 Hook 对象
  const hook = mountWorkInProgressHook();

  // 2. 创建 ref 对象
  const ref = { current: initialValue };

  // 3. 保存 ref 对象到 memoizedState
  hook.memoizedState = ref;

  // 4. 返回 ref 对象
  return ref;
}
```

`mountRef` 的执行流程：调用 `mountWorkInProgressHook` 创建新的 Hook 对象并加入链表，创建一个普通的 JavaScript 对象 `{ current: initialValue }`，将这个 ref 对象直接存储到 `hook.memoizedState` 中，最后返回 ref 对象供组件使用。注意这里创建的 ref 对象是一个普通对象，不是响应式的，修改 `ref.current` 不会触发任何更新机制。

## updateRef：更新渲染

当 dispatcher 选择 `updateRef` 时，这个函数会被调用。它的逻辑极其简单：获取 Hook 对象，直接返回缓存的 ref 对象。

```ts
function updateRef<T>(initialValue: T): { current: T } {
  // 1. 获取当前 Hook 对象
  const hook = updateWorkInProgressHook();

  // 2. 直接返回缓存的 ref 对象
  return hook.memoizedState;
}
```

`updateRef` 的执行流程：通过 `updateWorkInProgressHook` 获取对应的 Hook 对象，从 `hook.memoizedState` 中取出之前缓存的 ref 对象，直接返回这个 ref 对象。注意这里不会创建新的 ref 对象，也不会使用传入的 `initialValue` 参数，始终返回首次渲染时创建的那个 ref 对象。这保证了 ref 对象的引用在整个组件生命周期内保持不变。

## useRef 与 useState 的区别

useRef 和 useState 都可以在组件中存储值，但它们有本质的区别。

### 是否触发重新渲染

useState 用于管理会影响 UI 的状态，当调用 setState 更新状态时，会触发组件重新渲染。React 会调度一次新的渲染，执行组件函数，计算新的 UI 并更新到页面上。useRef 用于存储不影响 UI 的可变值，当修改 `ref.current` 时，不会触发组件重新渲染。React 完全不会感知到 ref 的变化，组件函数不会重新执行，UI 也不会更新。

### 引用的持久性

useState 每次渲染都会重新创建状态值，虽然 React 内部会保持状态的连续性，但从组件的角度看，每次渲染拿到的都是新的状态值。对于对象或数组类型的状态，如果需要保持引用不变，需要手动确保不创建新对象。useRef 返回的 ref 对象在整个组件生命周期内引用始终不变，即使组件重新渲染多次，`useRef` 每次都返回同一个 ref 对象。这使得 ref 非常适合存储那些需要在多次渲染间共享但不需要触发更新的值。

### 实现原理

useState 基于 `updateReducer` 实现，维护一个 Update 队列来管理状态更新，支持优先级调度和批量更新。在 mount 阶段创建 Hook 对象、初始化状态和更新队列、创建 dispatch 函数，在 update 阶段处理更新队列、计算新状态、调度重新渲染。useRef 的实现要简单得多，在 mount 阶段创建一个普通对象 `{ current: initialValue }` 并缓存，在 update 阶段直接返回缓存的对象，没有任何比较、计算或调度逻辑。

下面通过流程图对比两者的执行过程：

![20260111114023](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260111114023.png)

从流程图可以看出，useState 的 mount 和 update 阶段都有复杂的逻辑，包括初始化状态、创建队列、处理更新、计算新状态、调度渲染等。而 useRef 的逻辑非常简单，mount 阶段只是创建并缓存一个普通对象，update 阶段直接返回缓存的对象，没有任何额外的计算或调度。

## 总结

useRef 是 React 提供的一个用于创建持久引用的 Hook，返回一个包含 `current` 属性的对象，这个对象在组件整个生命周期内引用不变。实现原理非常简单，通过 Dispatcher 机制在不同渲染阶段调用不同的实现函数，mount 阶段创建 Hook 对象和 ref 对象并缓存到 `hook.memoizedState`，update 阶段直接返回缓存的 ref 对象。

useRef 与 useState 的核心区别在于修改 `ref.current` 不会触发组件重新渲染，而调用 setState 会触发重新渲染。useState 基于 `updateReducer` 实现，维护 Update 队列管理状态更新，支持优先级调度和批量更新，实现复杂。useRef 只是创建并缓存一个普通对象，没有任何更新队列、状态计算或调度逻辑，实现简单。useState 返回的状态值每次渲染都会重新创建，useRef 返回的 ref 对象引用始终不变。


## 学习导航

- 上一篇：[19-02. useCallback 源码解析](19-02-useCallback源码解析.md)
- 下一篇：[21. useInsertionEffect 源码详解](21-useInsertionEffect-源码详解.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
