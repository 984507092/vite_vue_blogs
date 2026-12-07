---
title: "useInsertionEffect 源码详解"
description: "React 源码系列第 21 篇：useInsertionEffect 源码详解。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/21. useInsertionEffect 源码详解.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useInsertionEffect 源码详解

<MechanismDiagram id="react-commit-effect-phases" title="React提交：DOM、ref与不同Effect" />

**读图：** 左列给出本系列 React18 模型的 before-mutation、mutation、layout 与后续 passive 处理。Mutation 对可见宿主树应用变化，并处理对应清理；layout 阶段运行布局类 setup 与相关 ref 挂接。右侧强调 insertion effect 在变更相关处理中工作，不能依赖整个DOM或ref已经就绪；passive effect 可在不同调度条件下于绘制前执行，不能把本文中“绘制后”的简化描述当作保证。浏览器是否获得绘制机会由宿主和工作负载共同决定。

> **来源说明**：本页整理自用户提供的本地资料「21. useInsertionEffect 源码详解.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

useInsertionEffect 是 React 18 引入的一个专门为 CSS-in-JS 库设计的 Hook。它允许在 DOM 变更的同时插入样式，解决了运行时注入 `<style>` 标签的性能问题。它在 commit 阶段的 Mutation 子阶段同步执行，与 DOM 变更同时进行，确保样式在其他 Effects 读取布局之前就已经注入完成。

## 源码实现

useInsertionEffect 的源码实现与 useEffect 几乎完全相同，都基于相同的底层函数 `mountEffectImpl` 和 `updateEffectImpl`，只是传入的参数不同。

### mount 阶段：首次渲染

```ts
function mountInsertionEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  return mountEffectImpl(UpdateEffect, HookInsertion, create, deps);
}

function mountEffectImpl(fiberFlags, hookFlags, create, deps): void {
  // 创建 Hook 对象并加入链表
  const hook = mountWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;

  // 标记 Fiber 节点需要处理副作用
  currentlyRenderingFiber.flags |= fiberFlags;

  // 创建 Effect 对象并加入环形链表
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create,
    undefined,
    nextDeps
  );
}
```

mount 阶段的执行流程与 useEffect 完全一致。调用 `mountWorkInProgressHook` 创建 Hook 对象并加入 Hook 链表，通过 `pushEffect` 创建 Effect 对象并加入 Effect 环形链表，将 Effect 对象赋值给 `hook.memoizedState` 建立关联。关键区别在于传入的参数：`UpdateEffect` 作为 fiber flags，`HookInsertion` 作为 hook flags，这两个标记决定了 effect 的执行时机。

### update 阶段：更新渲染

```ts
function updateInsertionEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  return updateEffectImpl(UpdateEffect, HookInsertion, create, deps);
}

function updateEffectImpl(fiberFlags, hookFlags, create, deps): void {
  // 复用旧 Hook 对象
  const hook = updateWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  let destroy = undefined;

  if (currentHook !== null) {
    const prevEffect = currentHook.memoizedState;
    destroy = prevEffect.destroy;

    // 比较依赖项
    if (nextDeps !== null) {
      const prevDeps = prevEffect.deps;
      if (areHookInputsEqual(nextDeps, prevDeps)) {
        // 依赖未变化，创建不带 HookHasEffect 的 Effect
        hook.memoizedState = pushEffect(hookFlags, create, destroy, nextDeps);
        return;
      }
    }
  }

  // 依赖变化，标记需要执行
  currentlyRenderingFiber.flags |= fiberFlags;
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create,
    destroy,
    nextDeps
  );
}
```

update 阶段同样与 useEffect 一致。通过 `updateWorkInProgressHook` 复用旧 Hook 对象，从旧 Effect 对象提取 destroy 函数，使用 `areHookInputsEqual` 比较新旧依赖项，如果相同则创建不带 `HookHasEffect` 标记的 Effect（不会执行），如果不同则创建带 `HookHasEffect` 标记的 Effect（会执行）。

## 执行时机：commit 阶段的 Mutation 子阶段

useInsertionEffect 最关键的特性是它的执行时机。它在 commit 阶段的 Mutation 子阶段同步执行，与 DOM 变更同时进行。

```ts
// 源码位置：react-reconciler/src/ReactFiberCommitWork.old.js
function commitMutationEffectsOnFiber(finishedWork, root, lanes) {
  const flags = finishedWork.flags;

  // ... 处理子节点和位置

  switch (finishedWork.tag) {
    case FunctionComponent: {
      // ... 递归处理子节点

      if (flags & Update) {
        // useInsertionEffect：Mutation 阶段完整执行（清理 + 挂载）
        commitHookEffectListUnmount(
          HookInsertion | HookHasEffect,
          finishedWork
        );
        commitHookEffectListMount(HookInsertion | HookHasEffect, finishedWork);

        // useLayoutEffect：只在 Mutation 阶段执行清理
        commitHookEffectListUnmount(HookLayout | HookHasEffect, finishedWork);
      }
      break;
    }
  }
}
```

从源码可以清楚看到，useInsertionEffect 的清理函数和创建函数都在 Mutation 阶段同步执行，紧接着才是 useLayoutEffect 的清理函数。这个执行顺序至关重要，它确保了样式在 DOM 变更时就已经注入完成。

对比三个 Hook 的完整执行时机：

![20260115231252](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115231252.png)

从流程图可以看出三个 Hook 的执行时机差异。useInsertionEffect 在 Mutation 阶段完整执行，与 DOM 变更同步，先执行清理函数，立即执行创建函数。useLayoutEffect 在 Mutation 阶段执行清理函数，在 Layout 阶段执行创建函数，DOM 变更完成后同步执行，会阻塞浏览器渲染，此时可以读取最新的布局信息。useEffect 在 Before Mutation 阶段被调度，在浏览器完成渲染后异步执行，不会阻塞渲染，但可能看到闪烁。

## 实现原理：tag 标记的作用

三个 Hook 的核心区别在于传入 `mountEffectImpl` 和 `updateEffectImpl` 的参数不同，这些参数决定了 effect 的类型标记（tag）：

```ts
// useInsertionEffect
mountEffectImpl(UpdateEffect, HookInsertion, create, deps);

// useLayoutEffect
mountEffectImpl(UpdateEffect, HookLayout, create, deps);

// useEffect
mountEffectImpl(PassiveEffect | PassiveStaticEffect, HookPassive, create, deps);
```

在 commit 阶段，React 通过位运算检查 effect 的 tag 来决定是否执行：

```ts
// Mutation 阶段处理 useInsertionEffect
if ((effect.tag & HookInsertion) === HookInsertion) {
  // 执行 useInsertionEffect 的清理和创建
  commitHookEffectListUnmount(HookInsertion | HookHasEffect, finishedWork);
  commitHookEffectListMount(HookInsertion | HookHasEffect, finishedWork);
}

// Mutation 阶段处理 useLayoutEffect 的清理
if ((effect.tag & HookLayout) === HookLayout) {
  commitHookEffectListUnmount(HookLayout | HookHasEffect, finishedWork);
}

// Layout 阶段处理 useLayoutEffect 的创建
if ((effect.tag & HookLayout) === HookLayout) {
  commitHookEffectListMount(HookLayout | HookHasEffect, finishedWork);
}

// Passive 阶段处理 useEffect（异步调度）
if ((effect.tag & HookPassive) === HookPassive) {
  commitHookEffectListUnmount(HookPassive | HookHasEffect, finishedWork);
  commitHookEffectListMount(HookPassive | HookHasEffect, finishedWork);
}
```

通过不同的 tag 标记，React 可以在不同的阶段精确控制哪些 effect 需要执行，实现了灵活的副作用管理机制。

## 与 useEffect 和 useLayoutEffect 的对比

通过对比三个 Hook 可以更清楚地理解它们的定位和实现差异。

执行时机方面，useInsertionEffect 在 commit 阶段的 Mutation 子阶段同步执行，与 DOM 变更同时进行。useLayoutEffect 的清理在 Mutation 阶段，创建在 Layout 阶段同步执行，会阻塞浏览器渲染。useEffect 在 Before Mutation 阶段调度，在浏览器完成绘制后异步执行，不阻塞渲染。

执行顺序方面，useInsertionEffect 逐个组件执行清理和创建，是交错的。useLayoutEffect 和 useEffect 都是先执行所有组件的清理，再执行所有组件的创建。

性能影响方面，useInsertionEffect 同步执行会轻微阻塞 Mutation 阶段，但避免了额外的样式重新计算。useLayoutEffect 同步执行会阻塞浏览器渲染，可能导致页面卡顿。useEffect 异步执行不阻塞渲染，性能影响最小。

可以访问的内容方面，useInsertionEffect 执行时 DOM 正在变更，ref 未附加，状态更新不安全。useLayoutEffect 执行时 DOM 已更新，ref 已附加，可以安全读取布局和更新状态。useEffect 执行时浏览器已完成绘制，用户已能看到界面，可以进行任何操作。

## 总结

useInsertionEffect 是 React 18 为 CSS-in-JS 库设计的专用 Hook，在 commit 阶段的 Mutation 子阶段同步执行，与 DOM 变更同时进行。源码实现与 useEffect 几乎完全相同，都基于 `mountEffectImpl` 和 `updateEffectImpl`，区别在于传入的 tag 参数不同。

三个 Hook 的执行时机对比：useInsertionEffect 在 Mutation 阶段完整执行，与 DOM 变更同步。useLayoutEffect 在 Mutation 阶段执行清理，在 Layout 阶段执行创建，会阻塞浏览器渲染。useEffect 在 Before Mutation 阶段调度，浏览器渲染后异步执行，不阻塞渲染。

通过不同的 tag 标记（HookInsertion、HookLayout、HookPassive），React 可以在不同的阶段精确控制哪些 effect 需要执行。useInsertionEffect 使用 `HookInsertion` 标记，在 Mutation 阶段通过位运算检查并执行，确保样式在其他 Effects 读取布局之前就已经注入完成，避免了额外的样式重新计算和性能问题。


## 学习导航

- 上一篇：[20. useRef 源码解析](20-useRef-源码解析.md)
- 下一篇：[22. useImperativeHandle 源码详解](22-useImperativeHandle-源码详解.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
