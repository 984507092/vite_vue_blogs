---
title: "useMemo 源码解析"
description: "React 源码系列第 19 篇的 useMemo 独立知识点：Dispatcher、mountMemo、updateMemo 与依赖比较。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/19. useCallback 和 useMemo 源码解析.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useMemo 源码解析

<MechanismDiagram id="react-memo-dependency-cache" title="memo与Hook缓存：身份、依赖和重新计算" />

**读图：** 左列是 useMemo/useCallback 的依赖比较：React 按 Object.is 逐项比较本轮与前轮依赖，相同时可复用之前的值或函数身份，变化时重新计算或采用本轮函数。右列是 memo 组件的 props 比较，它与 Hook 缓存不是同一个缓存入口；组件自身状态和消费的 Context 仍能触发更新。遗漏依赖会让旧闭包被继续使用，增加缓存本身也有比较和保留成本。正确性不应依赖这些性能缓存永远不被丢弃。

> **来源说明**：本页整理自用户提供的本地资料「19. useCallback 和 useMemo 源码解析.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

**本页目标**：沿 Dispatcher → mountMemo / updateMemo → areHookInputsEqual 解释计算结果如何缓存。前置是 [useState 源码](./18-useState-源码解析.md)与函数组件的渲染过程。本页保留原稿第 1–134 行；同源的另一个 Hook 已独立为 [useCallback](./19-02-useCallback源码解析.md)。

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

## useMemo 源码解析

useMemo 用于缓存计算结果。它接收一个工厂函数和依赖项数组，在首次渲染时执行工厂函数获取值并缓存，在后续渲染时比较依赖项，如果依赖项未变化则返回缓存值，否则重新执行工厂函数计算新值。

### mountMemo：首次渲染

当 dispatcher 选择 `mountMemo` 时，这个函数会被调用。它的逻辑非常简单：创建 Hook 对象，执行计算函数获取值，将值和依赖项一起存储到 `hook.memoizedState`，返回计算结果。

```ts
function mountMemo<T>(
  nextCreate: () => T,
  deps: Array<mixed> | void | null
): T {
  // 1. 创建 Hook 对象
  const hook = mountWorkInProgressHook();

  // 2. 处理依赖项
  const nextDeps = deps === undefined ? null : deps;

  // 3. 执行计算函数获取值
  const nextValue = nextCreate();

  // 4. 保存值和依赖项到 memoizedState
  hook.memoizedState = [nextValue, nextDeps];

  // 5. 返回计算结果
  return nextValue;
}
```

`mountMemo` 的执行流程：调用 `mountWorkInProgressHook` 创建新的 Hook 对象并加入链表，将传入的 deps 赋值给 nextDeps（如果 deps 是 undefined 则设为 null），立即执行 nextCreate 函数计算值，将计算结果和依赖项以数组形式 `[value, deps]` 存储到 `hook.memoizedState`，最后返回计算得到的值供组件使用。

### updateMemo：更新渲染

当 dispatcher 选择 `updateMemo` 时，这个函数会被调用。它的核心逻辑是比较新旧依赖项，如果依赖项没有变化就返回缓存的值，否则重新计算。

```ts
function updateMemo<T>(
  nextCreate: () => T,
  deps: Array<mixed> | void | null
): T {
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
        // 依赖项相同，返回缓存值
        return prevState[0];
      }
    }
  }

  // 4. 依赖项改变，重新计算
  const nextValue = nextCreate();
  hook.memoizedState = [nextValue, nextDeps];
  return nextValue;
}
```

`updateMemo` 的执行流程：通过 `updateWorkInProgressHook` 获取对应的 Hook 对象，从 `hook.memoizedState` 中取出上次的值和依赖项（`prevState[0]` 是值，`prevState[1]` 是依赖项）。如果 prevState 不为 null 且传入了新的依赖项，就调用 `areHookInputsEqual` 比较新旧依赖项。如果依赖项完全相同，直接返回缓存的 `prevState[0]`，避免重新计算。如果依赖项不同或者没有上次的状态，就执行 `nextCreate()` 重新计算，将新的值和依赖项更新到 `hook.memoizedState`，返回新计算的值。

### areHookInputsEqual：依赖项比较

依赖项的比较是通过 `areHookInputsEqual` 函数完成的，它使用 `Object.is` 逐个比较数组中的每个元素：

```ts
function areHookInputsEqual(
  nextDeps: Array<mixed>,
  prevDeps: Array<mixed> | null
): boolean {
  // 1. 如果上次没有依赖项，返回 false
  if (prevDeps === null) {
    return false;
  }

  // 2. 逐个比较每个依赖项
  for (let i = 0; i < prevDeps.length && i < nextDeps.length; i++) {
    if (is(nextDeps[i], prevDeps[i])) {
      continue;
    }
    return false;
  }

  return true;
}
```

这个函数首先检查 prevDeps 是否为 null，如果是则返回 false 表示依赖项不相等。然后使用 for 循环遍历依赖项数组，通过 `is` 函数（即 `Object.is`）比较新旧依赖项的每个元素。如果发现任何一个元素不相等，立即返回 false。只有当所有元素都相等时，才返回 true。

需要注意的是，`Object.is` 比较的是值的相等性，对于对象和数组比较的是引用。这意味着如果依赖项中包含对象或数组，每次渲染时传入新的对象或数组都会导致依赖项不相等，从而触发重新计算。因此在使用 useMemo 时，应该确保依赖项的引用保持稳定，或者使用基本类型值作为依赖项。


## 常见坑与练习验收

源码中的缓存服务于性能优化；组件正确性不能依赖缓存一直存在。观察本页依赖比较代码，再写一个带对象依赖的最小组件，比较“每次创建新对象”和“使用稳定基本类型依赖”的差异，解释何时会重新计算。阅读的是内部实现，实际使用请结合 [useMemo 公共参考](https://react.dev/reference/react/useMemo)。

原稿中的两个 Hook 关系、使用场景与综合总结完整保留在 [useCallback 页](./19-02-useCallback源码解析.md#总结)。

## 学习导航

- 上一篇：[18. useState 源码解析](./18-useState-源码解析.md)
- 下一知识点：[19-02. useCallback 源码解析](./19-02-useCallback源码解析.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。
