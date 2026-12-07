---
title: "useCallback 源码解析"
description: "React 源码系列第 19 篇的 useCallback 独立知识点：Dispatcher、mountCallback、updateCallback 与函数引用缓存。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/19. useCallback 和 useMemo 源码解析.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useCallback 源码解析

<MechanismDiagram id="react-memo-dependency-cache" title="memo与Hook缓存：身份、依赖和重新计算" />

**读图：** 左列是 useMemo/useCallback 的依赖比较：React 按 Object.is 逐项比较本轮与前轮依赖，相同时可复用之前的值或函数身份，变化时重新计算或采用本轮函数。右列是 memo 组件的 props 比较，它与 Hook 缓存不是同一个缓存入口；组件自身状态和消费的 Context 仍能触发更新。遗漏依赖会让旧闭包被继续使用，增加缓存本身也有比较和保留成本。正确性不应依赖这些性能缓存永远不被丢弃。

> **来源说明**：本页整理自用户提供的本地资料「19. useCallback 和 useMemo 源码解析.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

**本页目标**：解释为什么 useCallback 保存的是函数引用，以及依赖变化时会返回哪个函数。前置是 [useMemo 的依赖比较](./19-01-useMemo源码解析.md#arehookinputsequal-依赖项比较)；下面共享原稿第 1–36 行的 Dispatcher 前置，主体保留第 135–212 行及完整总结。

## 共享 Dispatcher 前置

useCallback 和 useMemo 是 React 提供的两个性能优化 Hook，用于缓存函数引用和计算结果。它们通过比较依赖项来决定是返回缓存值还是重新计算，在 mount 和 update 阶段有不同的实现。

## 加载阶段处理

在函数组件加载时，React 会调用一次函数 `renderWithHooks`，这个函数会根据当前的渲染阶段选择对应的 Dispatcher，从而决定调用哪个版本的 Hook 实现。

### HooksDispatcherOnMount：首次加载

在组件首次渲染时，React 会使用 `HooksDispatcherOnMount` 对象，这个对象将 Hook 函数映射到对应的 mount 实现：

```ts
const HooksDispatcherOnMount: Dispatcher = {
  useCallback: mountCallback,
  useMemo: mountMemo,
};
```

当组件第一次调用 `useCallback` 或 `useMemo` 时，实际上会通过这个 dispatcher 对象调用 `mountCallback` 或 `mountMemo` 函数。这些函数负责创建 Hook 对象、初始化状态，并将回调函数或计算结果缓存起来。

### HooksDispatcherOnUpdate：更新阶段

在组件更新渲染时，React 会切换到 `HooksDispatcherOnUpdate` 对象：

```ts
const HooksDispatcherOnUpdate: Dispatcher = {
  useCallback: updateCallback,
  useMemo: updateMemo,
};
```

当组件再次调用 `useCallback` 或 `useMemo` 时，会通过这个 dispatcher 调用 `updateCallback` 或 `updateMemo` 函数。这些函数负责获取已有的 Hook 对象，比较依赖项，决定是返回缓存值还是更新值。

### Dispatcher 切换机制

React 在 `renderWithHooks` 函数中通过 `ReactCurrentDispatcher.current` 来控制当前使用哪个 dispatcher。在组件首次渲染时设置为 `HooksDispatcherOnMount`，在更新渲染时设置为 `HooksDispatcherOnUpdate`。这种设计让 React 可以在不同阶段使用不同的 Hook 实现，同时对开发者透明，开发者只需要调用 `useCallback` 或 `useMemo`，React 会自动调用正确的实现函数。


## useCallback 源码解析

useCallback 用于缓存回调函数的引用。它接收一个回调函数和依赖项数组，在首次渲染时直接缓存函数引用，在后续渲染时比较依赖项，如果依赖项未变化则返回缓存的函数引用，否则返回新的函数引用。

### mountCallback：首次渲染

当 dispatcher 选择 `mountCallback` 时，这个函数会被调用。它的逻辑比 `mountMemo` 更加简单，因为它不需要执行回调函数，只需要直接缓存函数引用即可。

```ts
function mountCallback<T>(callback: T, deps: Array<mixed> | void | null): T {
  // 1. 创建 Hook 对象
  const hook = mountWorkInProgressHook();

  // 2. 处理依赖项
  const nextDeps = deps === undefined ? null : deps;

  // 3. 保存回调函数和依赖项到 memoizedState
  hook.memoizedState = [callback, nextDeps];

  // 4. 直接返回回调函数
  return callback;
}
```

`mountCallback` 的执行流程：调用 `mountWorkInProgressHook` 创建新的 Hook 对象并加入链表，将传入的 deps 赋值给 nextDeps（如果 deps 是 undefined 则设为 null），将回调函数和依赖项以数组形式 `[callback, deps]` 存储到 `hook.memoizedState`，最后直接返回传入的回调函数。注意这里与 `mountMemo` 的关键区别：`mountMemo` 会执行 `nextCreate()` 来计算值，而 `mountCallback` 直接返回传入的函数，不执行它。

### updateCallback：更新渲染

当 dispatcher 选择 `updateCallback` 时，这个函数会被调用。它的逻辑与 `updateMemo` 几乎完全一致，都是通过比较依赖项来决定是返回缓存的函数还是返回新的函数。

```ts
function updateCallback<T>(callback: T, deps: Array<mixed> | void | null): T {
  // 1. 获取当前 Hook 对象
  const hook = updateWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  const prevState = hook.memoizedState;

  // 2. 如果有上次的状态
  if (prevState !== null) {
    if (nextDeps !== null) {
      const prevDeps = prevState[1];

      // 3. 比较依赖项是否相同
      if (areHookInputsEqual(nextDeps, prevDeps)) {
        // 依赖项相同，返回缓存的回调函数
        return prevState[0];
      }
    }
  }

  // 4. 依赖项改变，更新并返回新的回调函数
  hook.memoizedState = [callback, nextDeps];
  return callback;
}
```

`updateCallback` 的执行流程：通过 `updateWorkInProgressHook` 获取对应的 Hook 对象，从 `hook.memoizedState` 中取出上次的回调函数和依赖项（`prevState[0]` 是回调函数，`prevState[1]` 是依赖项）。如果 prevState 不为 null 且传入了新的依赖项，就调用 `areHookInputsEqual` 比较新旧依赖项。如果依赖项完全相同，直接返回缓存的 `prevState[0]`（上次的回调函数），保持函数引用不变。如果依赖项不同或者没有上次的状态，就将新的回调函数和依赖项更新到 `hook.memoizedState`，返回新的回调函数。

### useCallback 与 useMemo 的关系

从源码实现可以看出，`useCallback` 和 `useMemo` 的底层逻辑几乎完全相同，都使用 `areHookInputsEqual` 比较依赖项，都将值和依赖项存储在 `hook.memoizedState` 中。核心区别在于 `useMemo` 会立即执行传入的工厂函数并缓存返回值，而 `useCallback` 直接缓存传入的函数本身不执行。实际上 `useCallback(fn, deps)` 完全等价于 `useMemo(() => fn, deps)`。

下面通过流程图对比两者的执行过程：

![20260111112927](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260111112927.png)

从流程图可以看出，两者的主要区别在于 mount 阶段 `mountMemo` 会执行工厂函数获取返回值，而 `mountCallback` 直接保存传入的函数。update 阶段的逻辑完全一致，都是通过 `areHookInputsEqual` 比较依赖项来决定返回缓存值还是新值。

## 总结

useMemo 和 useCallback 是 React 提供的两个性能优化 Hook，实现原理几乎完全相同，都基于 `areHookInputsEqual` 函数比较依赖项来决定返回缓存值还是更新值。两个 Hook 通过 Dispatcher 机制在不同渲染阶段调用不同的实现函数，首次渲染时调用 mount 函数创建 Hook 对象并缓存值，更新渲染时调用 update 函数通过 `areHookInputsEqual` 比较依赖项。`areHookInputsEqual` 使用 `Object.is` 逐个比较依赖项，对基本类型比较值，对对象和数组比较引用。

useMemo 用于缓存计算结果，适合以下场景使用：需要执行复杂的数据处理、大量数组操作、递归计算等计算成本高的操作时，使用 useMemo 避免每次渲染都重新计算。需要将对象或数组作为 props 传递给使用 `React.memo` 优化的子组件时，使用 useMemo 保持引用稳定避免子组件不必要的重渲染。计算结果需要作为 `useEffect` 或其他 Hook 的依赖项时，使用 useMemo 避免因引用变化导致 Hook 频繁执行。不适合在简单的算术运算、字符串拼接等计算成本低的场景使用，也不适合在依赖项包含每次都创建新引用的对象或数组的场景使用，因为会导致缓存频繁失效。

useCallback 用于缓存函数引用，适合以下场景使用：将回调函数作为 props 传递给使用 `React.memo` 优化的子组件时，使用 useCallback 保持函数引用稳定避免子组件不必要的重渲染。回调函数作为 `useEffect`、`useMemo` 等 Hook 的依赖项时，使用 useCallback 避免因函数引用变化导致这些 Hook 频繁执行。在自定义 Hook 中需要返回函数时，使用 useCallback 提供稳定的函数引用避免使用该 Hook 的组件频繁更新。函数内部包含复杂的闭包捕获或 bind 操作导致创建成本高时，使用 useCallback 避免重复创建。不适合在子组件未使用 `React.memo` 优化、回调函数不作为依赖项使用、只在事件处理中直接调用的场景使用，因为函数引用是否稳定并不重要。

`useCallback(fn, deps)` 完全等价于 `useMemo(() => fn, deps)`，两者区别仅在于语义。使用这两个 Hook 都有额外开销，包括创建 Hook 对象、存储缓存、调用 `areHookInputsEqual` 比较依赖项，只应在确实需要优化的场景下使用。依赖项应优先使用基本类型值，对象和数组需保证引用稳定，必须包含所有使用的外部变量避免闭包陷阱，可使用 ref 或 setState 函数式更新来避免某些依赖。过度使用不仅不会提升性能，反而增加代码复杂度和运行开销，应通过性能分析工具识别真正瓶颈再针对性使用。


## 常见坑与练习验收

稳定函数引用不会自动阻止所有子组件更新，也不会把闭包里的值自动变成最新值。沿本页 mount 与 update 的代码，分别解释“依赖相同”“依赖改变”和“没有依赖数组”时返回哪一个函数。写一个依赖组件状态的回调，核对依赖是否完整；公共使用语义参考 [useCallback](https://react.dev/reference/react/useCallback)。

## 学习导航

- 上一知识点：[19-01. useMemo 源码解析](./19-01-useMemo源码解析.md)
- 下一篇：[20. useRef 源码解析](./20-useRef-源码解析.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。
