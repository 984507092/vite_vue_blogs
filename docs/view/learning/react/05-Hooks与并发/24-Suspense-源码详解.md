---
title: "Suspense 源码详解"
description: "React 源码系列第 24 篇：Suspense 源码详解。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/24. Suspense 源码详解.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# Suspense 源码详解

<MechanismDiagram id="react-suspense-retry-boundary" title="Suspense：挂起、边界反馈与重试" />

**读图：** 左列是在受支持的数据或代码加载方案下渲染子树，尚未就绪时让最近合适的 Suspense 边界处理等待。右列区分首次 fallback 与过渡中可能保留已有界面的策略。图中错误边限定为客户端渲染或客户端重试仍失败时交给错误边界。流式服务器渲染中的某些子树错误可先输出最近 Suspense 的 fallback，客户端再尝试渲染；不能把服务器首次错误直接等同于最终错误页。普通 Effect 请求仍需自行管理 loading。

> **来源说明**：本页整理自用户提供的本地资料「24. Suspense 源码详解.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

Suspense 是 React 提供的组件，用于处理异步数据加载和代码分割。在传统方式中，每个组件都需要自己管理 loading 状态，这导致状态管理复杂且容易出错。Suspense 允许我们以声明式的方式处理异步加载，将组件的等待逻辑与展示逻辑分离，让代码更加简洁和易于维护。

Suspense 的核心实现基于异常捕获机制。当子组件需要等待某些异步操作时，会抛出一个 Promise，Suspense 捕获这个 Promise 并显示 fallback UI。等 Promise 完成后，Suspense 会重新渲染子组件，展示真实内容。这种设计巧妙地利用了 JavaScript 的异常处理机制，实现了控制流的转移，避免了复杂的状态管理。

Suspense 的使用非常简单，只需要将异步组件包裹在 Suspense 中，并提供 fallback 属性指定加载时显示的 UI。下面是一个简单的使用示例：

> **版本校注（2026-12-07）**：下例的 `use(promise)` 属于 React 19 的公开 API；本系列追踪的 React 18.2 稳定版不能直接照此运行。React 19 示例需从 `react` 显式导入 `use` 与 `Suspense`，并保持被读取 Promise 的身份稳定。若继续阅读 React 18.2 源码，可用该版本支持的 `lazy` 代码分割或兼容的数据框架观察挂起与重试，不要自行补一个同名 `use` 假装获得该 API。相关规则见 [React use 参考](https://react.dev/reference/react/use)。

```js
// Test.js
const promise = new Promise((resolve) => {
  setTimeout(resolve, 1000, "state");
});

const Test = () => {
  const state = use(promise);
  return <div>{state}</div>;
};

// App.js
function App() {
  return (
    <Suspense fallback={<div>loading...</div>}>
      <Test />
    </Suspense>
  );
}
```

运行效果：页面会先显示 `loading...`，1 秒后显示 `state`。整个过程无需手动管理 loading 状态，Suspense 会自动处理异步加载和 UI 切换。

在源码中，Suspense 组件通过一个 Symbol 类型来标识，这样可以确保类型的唯一性和安全性：

```js
export const REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
```

## 基本流程

在深入了解细节之前，我们先了解一下 lazy + Suspense 的基本原理。这里需要一些 React 渲染流程的基本知识。为了统一，在后续将动态加载的组件称为 primary 组件，fallback 传入的组件称为 fallback 组件，与源码保持一致。

Suspense 组件的树结构关系如下：Suspense 作为父节点，primary 和 fallback 都是其子节点。但在渲染时，Suspense 会根据 primary 的加载状态决定返回哪个子节点。

![20260115204128](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204128.png)

当 React 在 beginWork 的过程中遇到一个 Suspense 组件时，整个流程如下：

![20260115204350](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204350.png)

详细步骤说明如下：

Suspense 会首先将 primary 组件作为其子节点，根据 React 的遍历算法，下一个遍历的组件就是未加载完成的 primary 组件。当遍历到 primary 组件时，如果组件尚未加载完成，primary 组件会抛出一个异常，该异常的内容是组件加载的 Promise。

React 捕获到异常后，发现它是一个 Promise，会为 Promise 的 then 方法添加一个回调函数来触发 Suspense 组件的更新，并将 workInProgress 重新设置为 Suspense。因此在一次 beginWork 中，Suspense 会被访问两次。

第二次遍历到 Suspense 时，会将 primary 和 fallback 都生成 fiber 节点，primary 为 Suspense 的直接子节点，但 Suspense 会在 beginWork 阶段直接返回 fallback，从而跳过 primary 的遍历。本次渲染结束后，屏幕上会展示 fallback 的内容。

当 primary 组件加载完成后，会触发 then 回调，在 Suspense 上调度一个更新。由于此时加载已经完成，Suspense 会直接渲染加载完成的 primary 组件，并删除 fallback 组件。

整个 beginWork 遍历顺序可以用以下流程图表示：

![20260115204425](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204425.png)

相对于普通的组件，Suspense 主要有两个不同的流程：primary 组件会抛出异常，React 捕获异常后继续 beginWork 阶段；整个 beginWork 节点，Suspense 会被访问两次。简化后的核心逻辑：

![20260115204601](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204601.png)

了解了基本流程后，在深入源码实现之前，我们需要先理解 Offscreen 组件，因为它是 Suspense 实现的关键。

## Offscreen 组件

Offscreen 是 React 内部用于管理内容可见性的组件类型，Suspense 使用它来包装 primary 内容，实现 fallback 和 primary 之间的切换。

Offscreen 组件本身不会渲染任何 DOM 元素，它只是一个逻辑容器，通过 `mode` 属性控制其子内容的可见性。

在 Suspense 的实现中，Offscreen 组件有两个主要作用：

首先，当显示 fallback 时，Suspense 需要同时维护 primary 和 fallback 两棵树。primary 被包装在 Offscreen（mode: "hidden"）中，fallback 作为 Fragment 直接显示。这样 React 可以在后台继续渲染 primary，即使它尚未加载完成。

其次，当 Promise 解析后，Suspense 需要从 fallback 切换到 primary。通过 Offscreen 的 mode 属性（从 "hidden" 切换到 "visible"），可以实现平滑的切换，而不需要重新创建整个 fiber 树。

Offscreen 组件通过 `mode` 属性控制可见性：

- `"visible"`：内容正常显示在屏幕上，这是默认模式
- `"hidden"`：内容在后台渲染但不显示在屏幕上，用于 Suspense 的 fallback 场景

在 Suspense 的实现中，Offscreen 的使用场景如下：

![20260115204627](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204627.png)

当 `showFallback` 为 `true` 时：

- primary 被包装成 Offscreen（mode: "hidden"），在后台渲染但不显示
- fallback 作为 Fragment 直接显示在屏幕上
- React 可以继续尝试渲染 primary，如果遇到未完成的 Promise，会抛出异常进入异常处理流程

当 `showFallback` 为 `false` 时：

- primary 被包装成 Offscreen（mode: "visible"），正常显示在屏幕上
- 不创建 fallback fiber

在 Suspense 中，fiber 树的结构如下：

- Suspense 的 `firstChild` 指向 Offscreen fiber（包含 primary）
- Offscreen 的 `sibling` 指向 Fragment fiber（包含 fallback，仅在 showFallback 为 true 时存在）

这种结构使得 Suspense 可以同时管理两个分支，但只显示其中一个。

![20260115204650](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204650.png)

使用 Offscreen 组件包装 primary 内容有以下优势：

1.  预渲染能力 ：即使 primary 尚未加载完成，React 也会尝试在后台渲染它。如果遇到未完成的 Promise，会抛出异常。如果 Promise 已经完成，可以直接显示，无需等待。

2.  状态保持 ：当从 fallback 切换到 primary 时，由于 primary 一直在后台渲染，其状态和副作用都得到了保持，可以实现平滑的切换。

3.  性能优化 ：通过 mode 属性控制可见性，避免了频繁创建和销毁 fiber 节点，提高了性能。

了解了 Offscreen 组件后，我们来看看 Suspense 的核心实现。当 React 在 beginWork 阶段遇到 Suspense 组件时，会调用 `updateSuspenseComponent` 函数来处理更新逻辑。

## updateSuspenseComponent

`updateSuspenseComponent` 是 Suspense 组件的核心更新函数，负责决定渲染主内容还是 fallback。

函数的核心逻辑分为三个部分：

首先，判断是否需要显示 fallback。通过检查 `DidCapture` 标记或调用 `shouldRemainOnFallback` 函数来决定。

然后，处理 Suspense 上下文。设置默认的浅层上下文并推入栈中。

最后，根据是首次挂载还是更新，以及 `showFallback` 的值，调用不同的函数来处理渲染分支。

```ts
function updateSuspenseComponent(current, workInProgress, renderLanes) {
const nextProps = workInProgress.pendingProps;

  // 获取当前的 Suspense 上下文
  let suspenseContext: SuspenseContext = suspenseStackCursor.current;

let showFallback = false;
  // 检查是否有 DidCapture 标记，表示子组件已经挂起
const didSuspend = (workInProgress.flags & DidCapture) !== NoFlags;

  // 判断是否需要显示 fallback
if (
  didSuspend ||
    shouldRemainOnFallback(
      suspenseContext,
      current,
      workInProgress,
      renderLanes
    )
  ) {
    // 子组件已经挂起，切换到渲染 fallback
  showFallback = true;
    // 清除 DidCapture 标记
  workInProgress.flags &= ~DidCapture;
  } else {
    // 尝试渲染主内容
    // 如果是首次挂载或当前正在显示 fallback，需要更新 Suspense 上下文
    if (
      current === null ||
      (current.memoizedState: null | SuspenseState) !== null
    ) {
      // 标记这个子树有一个不可见的父节点可以处理 fallback 状态
      suspenseContext = addSubtreeSuspenseContext(
        suspenseContext,
        InvisibleParentSuspenseContext
      );
    }
  }

  // 设置默认的浅层 Suspense 上下文
  suspenseContext = setDefaultShallowSuspenseContext(suspenseContext);
  // 将上下文推入栈中
  pushSuspenseContext(workInProgress, suspenseContext);

  // 根据是首次挂载还是更新，走不同的逻辑分支
if (current === null) {
    // 首次挂载
  const nextPrimaryChildren = nextProps.children;
  const nextFallbackChildren = nextProps.fallback;

  if (showFallback) {
      // 需要显示 fallback
    const fallbackFragment = mountSuspenseFallbackChildren(
      workInProgress,
      nextPrimaryChildren,
      nextFallbackChildren,
      renderLanes
    );
    const primaryChildFragment: Fiber = (workInProgress.child: any);
      // 为主内容设置 offscreen 状态
    primaryChildFragment.memoizedState =
      mountSuspenseOffscreenState(renderLanes);
      // 标记 Suspense 为挂起状态
      workInProgress.memoizedState = SUSPENDED_MARKER;
      return fallbackFragment;
    } else {
      // 正常渲染主内容
      return mountSuspensePrimaryChildren(
        workInProgress,
        nextPrimaryChildren,
        renderLanes
      );
    }
  } else {
    // 更新阶段
    if (showFallback) {
      // 需要显示 fallback
      const nextFallbackChildren = nextProps.fallback;
      const nextPrimaryChildren = nextProps.children;
      const fallbackChildFragment = updateSuspenseFallbackChildren(
        current,
        workInProgress,
        nextPrimaryChildren,
        nextFallbackChildren,
        renderLanes
      );
      const primaryChildFragment: Fiber = (workInProgress.child: any);
      const prevOffscreenState: OffscreenState | null = (current.child: any)
        .memoizedState;
      // 更新或创建 offscreen 状态
      primaryChildFragment.memoizedState =
        prevOffscreenState === null
          ? mountSuspenseOffscreenState(renderLanes)
          : updateSuspenseOffscreenState(prevOffscreenState, renderLanes);
      // 设置剩余工作 lanes
    primaryChildFragment.childLanes = getRemainingWorkInPrimaryTree(
      current,
      renderLanes
    );
      // 标记为挂起状态
    workInProgress.memoizedState = SUSPENDED_MARKER;
      return fallbackChildFragment;
    } else {
      // 正常更新主内容
      const nextPrimaryChildren = nextProps.children;
      const primaryChildFragment = updateSuspensePrimaryChildren(
        current,
        workInProgress,
        nextPrimaryChildren,
        renderLanes
      );
      // 清除挂起状态
      workInProgress.memoizedState = null;
      return primaryChildFragment;
    }
  }
}
```

下面是 `updateSuspenseComponent` 函数的完整决策流程图：

![20260115204950](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115204950.png)

函数的关键点如下：

`didSuspend` 通过检查 `DidCapture` 标记来判断子组件是否已经挂起。这个标记是在异常处理流程中设置的，表示子组件在渲染过程中抛出了 Promise。

`shouldRemainOnFallback` 判断是否应该继续停留在 fallback 状态。这涉及到优先级和过渡更新的处理，在某些情况下，即使没有 `DidCapture` 标记，也可能需要继续显示 fallback。

`showFallback` 根据上述判断结果决定是否显示 fallback，这是整个函数的核心决策变量。

Suspense 上下文通过 `suspenseStackCursor` 维护一个栈结构，用于跟踪嵌套的 Suspense 边界，这对于处理多层嵌套的 Suspense 组件非常重要。

首次挂载时使用 `mountSuspense*` 系列函数创建新的 fiber 节点，更新时使用 `updateSuspense*` 系列函数更新现有的 fiber 节点。

当显示 fallback 时，primary 内容会被设置为 offscreen 状态，这样可以在后台继续渲染，但不会显示在屏幕上。

```ts
function updateSuspenseComponent(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes
) {
  const nextProps = workInProgress.pendingProps;

  // 获取当前的 Suspense 上下文
  let suspenseContext: SuspenseContext = suspenseStackCursor.current;

  let showFallback = false;
  // 检查是否有 DidCapture 标记，表示子组件已经挂起
  const didSuspend = (workInProgress.flags & DidCapture) !== NoFlags;

  // 判断是否需要显示 fallback
  if (
    didSuspend ||
    shouldRemainOnFallback(
      suspenseContext,
      current,
      workInProgress,
      renderLanes
    )
  ) {
    // 子组件已经挂起，切换到渲染 fallback
    showFallback = true;
    // 清除 DidCapture 标记
    workInProgress.flags &= ~DidCapture;
  } else {
    // 尝试渲染主内容
    // 如果是首次挂载或当前正在显示 fallback，需要更新 Suspense 上下文
    if (
      current === null ||
      (current.memoizedState: null | SuspenseState) !== null
    ) {
      // 标记这个子树有一个不可见的父节点可以处理 fallback 状态
      suspenseContext = addSubtreeSuspenseContext(
        suspenseContext,
        InvisibleParentSuspenseContext
      );
    }
  }

  // 设置默认的浅层 Suspense 上下文
  suspenseContext = setDefaultShallowSuspenseContext(suspenseContext);
  // 将上下文推入栈中
  pushSuspenseContext(workInProgress, suspenseContext);

  // 根据是首次挂载还是更新，走不同的逻辑分支
  if (current === null) {
    // 首次挂载
    const nextPrimaryChildren = nextProps.children;
    const nextFallbackChildren = nextProps.fallback;

    if (showFallback) {
      // 需要显示 fallback
      const fallbackFragment = mountSuspenseFallbackChildren(
        workInProgress,
        nextPrimaryChildren,
        nextFallbackChildren,
        renderLanes
      );
      const primaryChildFragment: Fiber = (workInProgress.child: any);
      // 为主内容设置 offscreen 状态
      primaryChildFragment.memoizedState =
        mountSuspenseOffscreenState(renderLanes);
      // 标记 Suspense 为挂起状态
      workInProgress.memoizedState = SUSPENDED_MARKER;
    return fallbackFragment;
  } else {
      // 正常渲染主内容
    return mountSuspensePrimaryChildren(
      workInProgress,
      nextPrimaryChildren,
      renderLanes
    );
    }
  } else {
    // 更新阶段
    if (showFallback) {
      // 需要显示 fallback
      const nextFallbackChildren = nextProps.fallback;
      const nextPrimaryChildren = nextProps.children;
      const fallbackChildFragment = updateSuspenseFallbackChildren(
        current,
        workInProgress,
        nextPrimaryChildren,
        nextFallbackChildren,
        renderLanes
      );
      const primaryChildFragment: Fiber = (workInProgress.child: any);
      const prevOffscreenState: OffscreenState | null = (current.child: any)
        .memoizedState;
      // 更新或创建 offscreen 状态
      primaryChildFragment.memoizedState =
        prevOffscreenState === null
          ? mountSuspenseOffscreenState(renderLanes)
          : updateSuspenseOffscreenState(prevOffscreenState, renderLanes);
      // 设置剩余工作 lanes
      primaryChildFragment.childLanes = getRemainingWorkInPrimaryTree(
        current,
        renderLanes
      );
      // 标记为挂起状态
      workInProgress.memoizedState = SUSPENDED_MARKER;
      return fallbackChildFragment;
    } else {
      // 正常更新主内容
      const nextPrimaryChildren = nextProps.children;
      const primaryChildFragment = updateSuspensePrimaryChildren(
        current,
        workInProgress,
        nextPrimaryChildren,
        renderLanes
      );
      // 清除挂起状态
      workInProgress.memoizedState = null;
      return primaryChildFragment;
    }
  }
}
```

函数执行流程主要分为三个阶段：

第一阶段：变量判断。函数首先检查 `DidCapture` 标记或调用 `shouldRemainOnFallback` 函数，判断是否需要显示 fallback。如果需要，则设置 `showFallback` 为 true 并清除 `DidCapture` 标记。

第二阶段：处理 Suspense 上下文。无论是否需要显示 fallback，都需要设置默认的 Suspense 上下文并推入上下文栈，用于处理嵌套的 Suspense 组件。

第三阶段：选择渲染路径。根据是首次挂载还是更新，以及 `showFallback` 的值，调用不同的函数来处理。首次挂载时调用 `mountSuspense*` 系列函数，更新时调用 `updateSuspense*` 系列函数。如果需要显示 fallback，会创建或更新 fallback 相关的 fiber 节点并设置挂起状态；如果不需要，则直接处理 primary 内容。

![20260115205408](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205408.png)

通过这个流程可以看到，函数的核心决策点有两个：一是判断是否需要显示 fallback，二是判断是首次挂载还是更新。这两个决策点决定了最终会调用哪个具体的处理函数。

在函数执行过程中，涉及到的关键数据结构如下：

![20260115205444](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205444.png)

`workInProgress` 是当前正在处理的 Suspense fiber 节点。它的 `flags` 包含 `DidCapture` 标记，表示子组件已经挂起。`memoizedState` 设置为 `SUSPENDED_MARKER`，标记当前 Suspense 处于挂起状态。

`child` 指向第一个子节点，即 primary 的 Offscreen fiber。primary fiber 的 `memoizedState` 存储了 offscreen 状态，包含渲染优先级等信息。primary fiber 的 `sibling` 指向 fallback fiber（仅在显示 fallback 时存在）。

这种数据结构设计使得 Suspense 可以同时维护 primary 和 fallback 两个分支，通过 Offscreen 的 mode 属性控制哪个分支实际渲染到屏幕上。

### mountSuspenseFallbackChildren

当需要显示 fallback 时，这个函数会同时创建 primary 和 fallback 的 fiber 节点。

```ts
function mountSuspenseFallbackChildren(
  workInProgress,
  primaryChildren,
  fallbackChildren,
  renderLanes
) {
  const mode = workInProgress.mode;

  // 将 primary 包装成 Offscreen，mode 为 "hidden"
  const primaryChildProps: OffscreenProps = {
    mode: "hidden",
    children: primaryChildren,
  };

  // 创建 primary 对应的 Offscreen fiber
  const primaryChildFragment = mountWorkInProgressOffscreenFiber(
    primaryChildProps,
    mode,
    NoLanes
  );

  // 创建 fallback 对应的 Fragment fiber
  const fallbackChildFragment = createFiberFromFragment(
    fallbackChildren,
    mode,
    renderLanes,
    null
  );

  // 设置父子关系
  primaryChildFragment.return = workInProgress;
  fallbackChildFragment.return = workInProgress;
  // primary 的 sibling 指向 fallback
  primaryChildFragment.sibling = fallbackChildFragment;
  // Suspense 的 firstChild 指向 primary
  workInProgress.child = primaryChildFragment;

  // 返回 fallback fiber，这样 beginWork 会继续处理 fallback
  return fallbackChildFragment;
}
```

函数首先创建 primary 的 Offscreen fiber（mode 为 "hidden"），然后创建 fallback 的 Fragment fiber，最后设置它们之间的关系：primary 作为 Suspense 的 firstChild，fallback 作为 primary 的 sibling。

![20260115205600](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205600.png)

函数执行时，primary 被包装成 Offscreen（mode: "hidden"），在后台渲染但不显示在屏幕上。fallback 被创建为 Fragment，直接显示在屏幕上。

fiber 树结构中，Suspense 的 firstChild 指向 primary Offscreen fiber，primary 的 sibling 指向 fallback Fragment fiber。这种结构使得 Suspense 可以同时管理两个分支，但只显示其中一个。

函数返回 fallback fiber，使 beginWork 继续处理 fallback，最终在屏幕上显示 fallback 内容。同时，primary 内容会在后台继续渲染，如果遇到未完成的 Promise，会抛出异常进入异常处理流程。

### mountSuspensePrimaryChildren

当不需要显示 fallback 时，这个函数只创建 primary 的 fiber 节点。

```ts
function mountSuspensePrimaryChildren(
  workInProgress,
  primaryChildren,
  renderLanes
) {
  const mode = workInProgress.mode;
  const primaryChildProps: OffscreenProps = {
    mode: "visible",
    children: primaryChildren,
  };
  const primaryChildFragment = mountWorkInProgressOffscreenFiber(
    primaryChildProps,
    mode,
    renderLanes
  );
  primaryChildFragment.return = workInProgress;
  workInProgress.child = primaryChildFragment;
  return primaryChildFragment;
}
```

函数创建 primary 的 Offscreen fiber（mode 为 "visible"），设置 fiber 关系，将 primary 作为 Suspense 的 firstChild，最后返回 primary fiber。

![20260115205624](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205624.png)

函数执行时，primary 被包装成 Offscreen（mode: "visible"），直接显示在屏幕上。不创建 fallback fiber。

fiber 树结构中，Suspense 的 firstChild 指向 primary Offscreen fiber。

函数返回 primary fiber，beginWork 会继续处理 primary 内容。如果 primary 内容尚未加载完成，会在渲染过程中抛出异常，进入异常处理流程。

### mountWorkInProgressOffscreenFiber / createFiberFromOffscreen

这两个函数用于创建 Offscreen 类型的 fiber 节点。Offscreen 是 React 内部用于管理可见性的组件，Suspense 用它来包装 primary 内容，以便在显示 fallback 时隐藏 primary。

```ts
function mountWorkInProgressOffscreenFiber(
  offscreenProps: OffscreenProps,
  mode: TypeOfMode,
  renderLanes: Lanes
) {
  // The props argument to `createFiberFromOffscreen` is `any` typed, so we use
  // this wrapper function to constrain it.
  return createFiberFromOffscreen(offscreenProps, mode, NoLanes, null);
}

export function createFiberFromOffscreen(
  pendingProps: OffscreenProps,
  mode: TypeOfMode,
  lanes: Lanes,
  key: ReactKey
): Fiber {
  const fiber = createFiber(OffscreenComponent, pendingProps, key, mode);
  fiber.lanes = lanes;
  return fiber;
}
```

`mountWorkInProgressOffscreenFiber` 是一个包装函数，用于类型约束，它调用 `createFiberFromOffscreen` 来创建 Offscreen fiber。`createFiberFromOffscreen` 函数首先调用 `createFiber` 创建基础 fiber，tag 为 `OffscreenComponent`，然后设置 `fiber.lanes` 为传入的 lanes，最后返回创建的 fiber。这个函数创建的 fiber 节点用于包装 primary 内容，通过 `pendingProps.mode` 属性来控制可见性。

![20260115205644](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205644.png)

Offscreen 是 React 内部的组件类型，用于管理内容的可见性。通过 `pendingProps.mode` 属性控制可见性，`"visible"` 表示可见，`"hidden"` 表示隐藏。Suspense 使用 Offscreen 来包装 primary 内容，实现 fallback 和 primary 的切换。当 mode 为 "hidden" 时，primary 内容会在后台渲染但不显示；当 mode 为 "visible" 时，primary 内容会正常显示在屏幕上。fiber 的 lanes 属性用于标记这个 fiber 的渲染优先级，控制何时需要重新渲染。

### updateOffscreenComponent

当 beginWork 遍历到 Offscreen 组件时，会调用这个函数。它主要负责根据 mode 处理不同的渲染逻辑，然后协调子节点并返回子节点继续渲染。

```ts
function updateOffscreenComponent(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes,
  nextProps: OffscreenProps,
) {
  const nextChildren = nextProps.children;

  const prevState: OffscreenState | null =
    current !== null ? current.memoizedState : null;

  // 如果是首次挂载且没有 stateNode，创建 OffscreenInstance
  if (current === null && workInProgress.stateNode === null) {
    const primaryChildInstance: OffscreenInstance = {
      _visibility: OffscreenVisible,
      _pendingMarkers: null,
      _retryCache: null,
      _transitions: null,
    };
    workInProgress.stateNode = primaryChildInstance;
  }

  // 根据 mode 是 hidden 还是 visible 走不同的逻辑
  if (nextProps.mode === 'hidden') {
    // 渲染隐藏的树
    const didSuspend = (workInProgress.flags & DidCapture) !== NoFlags;
    if (didSuspend) {
      // 隐藏树中有内容挂起，延迟渲染
      const nextBaseLanes =
        prevState !== null
          ? mergeLanes(prevState.baseLanes, renderLanes)
          : renderLanes;
      return deferHiddenOffscreenComponent(
        current,
        workInProgress,
        nextBaseLanes,
        renderLanes,
        NoLanes,
      );
    }

    if (!includesSomeLane(renderLanes, (OffscreenLane: Lane))) {
      // 不在 OffscreenLane，延迟渲染
      const remainingChildLanes = (workInProgress.lanes =
        laneToLanes(OffscreenLane));
      const nextBaseLanes =
        prevState !== null
          ? mergeLanes(prevState.baseLanes, renderLanes)
          : renderLanes;
      return deferHiddenOffscreenComponent(
        current,
        workInProgress,
        nextBaseLanes,
        renderLanes,
        remainingChildLanes,
      );
    } else {
      // 在 OffscreenLane，继续渲染隐藏树
      const nextState: OffscreenState = {
        baseLanes: NoLanes,
        cachePool: null,
      };
      workInProgress.memoizedState = nextState;
      pushOffscreenSuspenseHandler(workInProgress);
    }
  } else {
    // 渲染可见的树
    if (prevState !== null) {
      // 从 hidden 切换到 visible
      workInProgress.memoizedState = null;
      reuseSuspenseHandlerOnStack(workInProgress);
    } else {
      // 一直是 visible，正常处理
      reuseSuspenseHandlerOnStack(workInProgress);
    }
  }

  // 协调子节点
  reconcileChildren(current, workInProgress, nextChildren, renderLanes);
  return workInProgress.child;
}
```

函数首先检查是否需要创建 OffscreenInstance，然后根据 `nextProps.mode` 是 "hidden" 还是 "visible" 走不同的逻辑分支。如果是 hidden 模式，会检查是否有挂起，以及是否在 OffscreenLane，决定是延迟渲染还是继续渲染。如果是 visible 模式，会处理从 hidden 到 visible 的转换。最后调用 `reconcileChildren` 协调子节点，返回子节点继续渲染。

![20260115205711](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205711.png)

在渲染阶段，当显示 fallback 时，primary 会被包装成 Offscreen（mode: "hidden"），fallback 会被创建为 Fragment。Suspense 返回 fallback fiber，beginWork 会继续处理 fallback，最终在屏幕上显示 fallback 内容。

当 beginWork 遍历到 Offscreen 组件时，会调用 `updateOffscreenComponent`。如果 mode 是 "hidden" 且不在 OffscreenLane，函数会延迟渲染并返回 null。如果在 OffscreenLane，会继续渲染 primary 内容（虽然此时是 hidden 状态）。

在渲染 primary 的过程中，如果 primary 组件使用了 `use` hook 且 Promise 尚未完成，会抛出异常，进入异常处理流程。

<!-- ### 更新阶段 -->

## handleThrow

当组件在渲染过程中抛出异常时，会调用 `handleThrow` 函数来处理。这个函数负责识别异常类型，设置相应的挂起原因，为后续的异常处理流程做准备。

```ts
function handleThrow(root: FiberRoot, thrownValue: any): void {
  // 重置 hooks 相关的状态
  resetHooksAfterThrow();

  // 根据异常类型设置挂起原因
  if (
    thrownValue === SuspenseException ||
    thrownValue === SuspenseActionException
  ) {
    // Suspense 异常，从全局变量中获取 promise
    thrownValue = getSuspendedThenable();
    // 设置为立即挂起，触发最近的 Suspense fallback
    workInProgressSuspendedReason = SuspendedOnImmediate;
  } else if (thrownValue === SuspenseyCommitException) {
    // Suspensey commit 异常
    thrownValue = getSuspendedThenable();
    workInProgressSuspendedReason = SuspendedOnInstance;
  } else if (thrownValue === SelectiveHydrationException) {
    // 选择性 hydration 异常
    workInProgressSuspendedReason = SuspendedOnHydration;
  } else {
    // 常规错误，检查是否是 wakeable（Promise）
    const isWakeable =
      thrownValue !== null &&
      typeof thrownValue === "object" &&
      typeof thrownValue.then === "function";

    workInProgressSuspendedReason = isWakeable
      ? SuspendedOnDeprecatedThrowPromise
      : SuspendedOnError;
  }

  // 保存抛出的值
  workInProgressThrownValue = thrownValue;

  const erroredWork = workInProgress;
  if (erroredWork === null) {
    // 致命错误，还没开始渲染就报错了
    workInProgressRootExitStatus = RootFatalErrored;
    logUncaughtError(
      root,
      createCapturedValueAtFiber(thrownValue, root.current)
    );
    return;
  }
}
```

函数首先重置 hooks 相关的状态，然后根据异常类型设置 `workInProgressSuspendedReason`。

如果是 Suspense 异常，会从全局变量中获取 Promise，并设置为 `SuspendedOnImmediate`，表示需要立即触发最近的 Suspense fallback。

如果是常规错误，会检查是否是 wakeable（Promise）。如果是则设置为 `SuspendedOnDeprecatedThrowPromise`，否则设置为 `SuspendedOnError`。

最后保存抛出的值到 `workInProgressThrownValue`，供后续处理使用。

![20260115205952](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115205952.png)

当组件在渲染过程中抛出异常时，`handleThrow` 函数会被调用来处理。函数根据异常类型设置不同的挂起原因，这些原因会在后续的 `renderRootSync` 中被使用，决定是触发 Suspense fallback 还是处理错误边界。对于 Suspense 异常，函数会从全局变量中获取 promise，并设置为 `SuspendedOnImmediate`，这样后续流程会立即触发最近的 Suspense fallback。

### shouldRemainOnPreviousScreen

`shouldRemainOnPreviousScreen` 函数用于判断是否应该停留在上一个屏幕，而不是立即显示 fallback。这个函数会考虑渲染优先级和用户体验，决定是等待数据加载还是立即显示 fallback。

```ts
export function shouldRemainOnPreviousScreen(): boolean {
  // 获取最近的 Suspense 边界
  const handler = getSuspenseHandler();
  if (handler === null) {
    // 没有 Suspense 边界可以提供 fallback，只能停留在上一个屏幕
    return true;
  }

  // 如果当前渲染任务只有 transition
  if (includesOnlyTransitions(workInProgressRootRenderLanes)) {
    if (getShellBoundary() === null) {
      // 在 shell 内部渲染，显示 fallback 会导致可见内容消失
      // 最好停留在上一个屏幕
      return true;
    } else {
      // 渲染的内容不是上一个屏幕的一部分
      // 最好尽快显示 fallback
      return false;
    }
  }

  // 如果当前渲染任务只有 retry 或包含 OffscreenLane
  if (
    includesOnlyRetries(workInProgressRootRenderLanes) ||
    includesSomeLane(workInProgressRootRenderLanes, OffscreenLane)
  ) {
    // 在重试时，如果最近的 Suspense 边界是 shell 边界，可以挂起渲染
    return handler === getShellBoundary();
  }

  // 对于其他所有 lanes，不应该等待数据加载
  return false;
}
```

函数首先获取最近的 Suspense 边界，如果没有边界，只能停留在上一个屏幕。

如果当前渲染任务只有 transition，会根据是否在 shell 内部决定。如果在 shell 内部，显示 fallback 会导致可见内容消失，最好停留在上一个屏幕。如果不在 shell 内部，最好尽快显示 fallback。

如果当前渲染任务只有 retry 或包含 OffscreenLane，会检查最近的 Suspense 边界是否是 shell 边界。

对于其他所有 lanes，不应该等待数据加载，返回 false。

![20260115210019](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115210019.png)

`getShellBoundary` 函数获取 `shellBoundary`，`shellBoundary` 代表最外层的 Suspense 组件。这个函数用于判断是否应该停留在上一个屏幕，主要考虑的是用户体验：如果显示 fallback 会导致可见内容消失，最好停留在上一个屏幕等待数据加载；如果显示 fallback 不会影响可见内容，最好尽快显示 fallback。

## renderRootSync

`renderRootSync` 是同步渲染的入口函数，负责执行同步渲染流程。当组件抛出异常后，`handleThrow` 会设置 `workInProgressSuspendedReason`，然后在 `renderRootSync` 的循环中检查这个状态，根据不同的挂起原因进行相应的处理。

```ts
function renderRootSync(
  root: FiberRoot,
  lanes: Lanes,
  shouldYieldForPrerendering: boolean
): RootExitStatus {
  // 保存并设置执行上下文
  const prevExecutionContext = executionContext;
  executionContext |= RenderContext;
  const prevDispatcher = pushDispatcher(root.containerInfo);
  const prevAsyncDispatcher = pushAsyncDispatcher();

  // 如果 root 或 lanes 发生变化，准备新的堆栈
  if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) {
    workInProgressTransitions = getTransitionsForLanes(root, lanes);
    prepareFreshStack(root, lanes);
  }

  let didSuspendInShell = false;
  let exitStatus = workInProgressRootExitStatus;
  outer: do {
    try {
      // 检查是否有挂起的原因
      if (
        workInProgressSuspendedReason !== NotSuspended &&
        workInProgress !== null
      ) {
        const unitOfWork = workInProgress;
        const thrownValue = workInProgressThrownValue;
        switch (workInProgressSuspendedReason) {
          case SuspendedOnHydration: {
            // 选择性 hydration，重置堆栈并退出
            resetWorkInProgressStack();
            exitStatus = RootSuspendedAtTheShell;
            break outer;
          }
          case SuspendedOnImmediate:
          case SuspendedOnData:
          case SuspendedOnAction:
          case SuspendedOnDeprecatedThrowPromise: {
            // 检查是否在 shell 中挂起（没有 Suspense 边界）
            if (getSuspenseHandler() === null) {
              didSuspendInShell = true;
            }
            // 重置挂起状态并展开工作循环
            const reason = workInProgressSuspendedReason;
            workInProgressSuspendedReason = NotSuspended;
            workInProgressThrownValue = null;
            throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
            break;
          }
          default: {
            // 其他情况，展开工作循环
            const reason = workInProgressSuspendedReason;
            workInProgressSuspendedReason = NotSuspended;
            workInProgressThrownValue = null;
            throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
            break;
          }
        }
      }
      // 执行同步工作循环
      workLoopSync();
      exitStatus = workInProgressRootExitStatus;
      break;
    } catch (thrownValue) {
      // 捕获异常并处理
      handleThrow(root, thrownValue);
    }
  } while (true);

  // 检查是否在 shell 中挂起，用于检测无限 ping 循环
  if (didSuspendInShell) {
    root.shellSuspendCounter++;
  }

  // 清理上下文
  resetContextDependencies();
  executionContext = prevExecutionContext;
  popDispatcher(prevDispatcher);
  popAsyncDispatcher(prevAsyncDispatcher);

  // 如果工作完成，清理工作进度
  if (workInProgress === null) {
    workInProgressRoot = null;
    workInProgressRootRenderLanes = NoLanes;
    finishQueueingConcurrentUpdates();
  }

  return exitStatus;
}
```

函数首先保存并设置执行上下文，然后检查是否需要准备新的堆栈。

进入 `do-while` 循环后，首先检查是否有挂起的原因。如果有，根据不同的挂起原因进行处理：对于 `SuspendedOnHydration`，重置堆栈并退出。对于其他 Suspense 相关的挂起原因，检查是否在 shell 中挂起（没有 Suspense 边界），然后调用 `throwAndUnwindWorkLoop` 展开工作循环。

如果没有挂起原因，直接调用 `workLoopSync` 执行同步工作循环。

如果在执行过程中抛出异常，会被 `catch` 捕获并调用 `handleThrow` 处理。

循环结束后，如果检测到在 shell 中挂起，会增加计数器用于检测无限 ping 循环。最后清理上下文，如果工作完成则清理工作进度，并返回退出状态。

![20260115210218](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115210218.png)

`renderRootSync` 是同步渲染的核心函数，它通过 `do-while` 循环持续执行渲染工作。

函数的执行流程分为三个阶段：初始化阶段设置执行上下文并准备堆栈；循环阶段检查是否有挂起原因，如果有则根据类型处理（Suspense 相关的挂起会调用 `throwAndUnwindWorkLoop` 展开工作循环，找到最近的 Suspense 边界并触发 fallback），如果没有则执行同步工作循环，如果抛出异常则调用 `handleThrow` 处理；清理阶段检测是否在 shell 中挂起（没有 Suspense 边界）并增加计数器用于检测无限 ping 循环，清理上下文，如果工作完成则清理工作进度，最后返回退出状态。

### throwAndUnwindWorkLoop

`throwAndUnwindWorkLoop` 函数用于展开抛出异常的工作循环，找到最近的 Suspense 或错误边界来处理异常。这是 `performUnitOfWork` 的一个分支，专门用于处理异常情况。

```ts
function throwAndUnwindWorkLoop(
  root: FiberRoot,
  unitOfWork: Fiber,
  thrownValue: mixed,
  suspendedReason: SuspendedReason
) {
  // 重置挂起的工作循环状态
  resetSuspendedWorkLoopOnUnwind(unitOfWork);

  const returnFiber = unitOfWork.return;
  try {
    // 找到并标记最近的可以处理此异常的 Suspense 或错误边界
    const didFatal = throwException(
      root,
      returnFiber,
      unitOfWork,
      thrownValue,
      workInProgressRootRenderLanes
    );
    if (didFatal) {
      // 致命错误，无法恢复
      panicOnRootError(root, thrownValue);
      return;
    }
  } catch (error) {
    // 处理错误时遇到问题，将错误向上冒泡到父节点
    if (returnFiber !== null) {
      workInProgress = returnFiber;
      throw error;
    } else {
      panicOnRootError(root, thrownValue);
      return;
    }
  }

  // 检查工作单元是否未完成
  if (unitOfWork.flags & Incomplete) {
    let skipSiblings;

    // 判断是否跳过兄弟节点
    if (getIsHydrating() || suspendedReason === SuspendedOnError) {
      // hydration 或错误处理时，总是跳过兄弟节点
      skipSiblings = true;
    } else if (
      !workInProgressRootIsPrerendering &&
      !includesSomeLane(workInProgressRootRenderLanes, OffscreenLane)
    ) {
      // 不是预渲染，跳过兄弟节点并标记
      skipSiblings = true;
      workInProgressRootDidSkipSuspendedSiblings = true;

      // 对于 Suspense 相关的挂起，调度重试
      if (
        suspendedReason === SuspendedOnData ||
        suspendedReason === SuspendedOnAction ||
        suspendedReason === SuspendedOnImmediate ||
        suspendedReason === SuspendedOnDeprecatedThrowPromise
      ) {
        const boundary = getSuspenseHandler();
        if (boundary !== null && boundary.tag === SuspenseComponent) {
          boundary.flags |= ScheduleRetry;
        }
      }
    } else {
      // 预渲染时，不跳过兄弟节点
      skipSiblings = false;
    }

    // 展开工作单元，向上遍历找到最近的边界
    unwindUnitOfWork(unitOfWork, skipSiblings);
  } else {
    // 工作单元已完成，完成工作单元（Legacy 模式）
    completeUnitOfWork(unitOfWork);
  }
}
```

函数首先重置挂起的工作循环状态，然后调用 `throwException` 找到最近的 Suspense 或错误边界。

如果 `throwException` 返回致命错误，会调用 `panicOnRootError` 处理。如果在处理过程中抛出异常，会将错误向上冒泡到父节点。

接下来检查工作单元是否未完成（`Incomplete` 标志）。如果未完成，需要判断是否跳过兄弟节点：在 hydration 或错误处理时总是跳过。在非预渲染情况下跳过并标记，同时对于 Suspense 相关的挂起调度重试。在预渲染时不跳过。

最后调用 `unwindUnitOfWork` 展开工作单元。如果工作单元已完成，则调用 `completeUnitOfWork` 完成工作单元（Legacy 模式）。

![20260115221206](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115221206.png)

`throwAndUnwindWorkLoop` 是处理异常的关键函数。它首先调用 `throwException` 找到最近的 Suspense 或错误边界，如果遇到致命错误则直接返回。对于未完成的工作单元，会根据不同的情况（hydration、错误处理、预渲染）决定是否跳过兄弟节点，并在适当的时候调度重试，然后调用 `unwindUnitOfWork` 展开工作单元。这个函数确保了异常能够被正确地传播到最近的边界进行处理。

### throwException

`throwException` 函数用于处理组件抛出的异常，找到最近的 Suspense 或错误边界来处理。这是异常处理的核心函数，负责标记边界、设置重试队列和附加 ping 监听器。

```ts
function throwException(
  root: FiberRoot,
  returnFiber: Fiber | null,
  sourceFiber: Fiber,
  value: mixed,
  rootRenderLanes: Lanes,
): boolean {
  // 标记源 fiber 未完成
  sourceFiber.flags |= Incomplete;

  // 检查是否是 wakeable（Promise）
  if (value !== null && typeof value === 'object' && typeof value.then === 'function') {
      const wakeable: Wakeable = (value: any);
    resetSuspendedComponent(sourceFiber, rootRenderLanes);

    // 获取最近的 Suspense 边界
      const suspenseBoundary = getSuspenseHandler();
      if (suspenseBoundary !== null) {
        switch (suspenseBoundary.tag) {
        case SuspenseComponent:
        case SuspenseListComponent: {
          // 在并发模式下处理挂起
          if (disableLegacyMode || sourceFiber.mode & ConcurrentMode) {
            if (getShellBoundary() === null) {
              // 在 shell 中挂起，延迟提交
              renderDidSuspendDelayIfPossible();
            } else {
              // 在 shell 外部挂起，如果是新边界则通知工作循环
            const current = suspenseBoundary.alternate;
            if (current === null) {
              renderDidSuspend();
            }
            }
          }

          // 标记 Suspense 边界应该捕获
            suspenseBoundary.flags &= ~ForceClientRender;
            markSuspenseBoundaryShouldCapture(
              suspenseBoundary,
              returnFiber,
              sourceFiber,
              root,
            rootRenderLanes,
            );

          // 检查是否是 Suspensey 资源
          const isSuspenseyResource = wakeable === noopSuspenseyCommitThenable;
            if (isSuspenseyResource) {
            // Suspensey 资源，调度重试
              suspenseBoundary.flags |= ScheduleRetry;
            } else {
            // 普通 Promise，添加到重试队列
            const retryQueue: RetryQueue | null = (suspenseBoundary.updateQueue: any);
              if (retryQueue === null) {
                suspenseBoundary.updateQueue = new Set([wakeable]);
              } else {
                retryQueue.add(wakeable);
              }

            // 在并发模式下附加 ping 监听器
            if (disableLegacyMode || suspenseBoundary.mode & ConcurrentMode) {
              attachPingListener(root, wakeable, rootRenderLanes);
            }
          }
            return false;
          }
        case OffscreenComponent: {
          // Offscreen 组件处理
          if (disableLegacyMode || suspenseBoundary.mode & ConcurrentMode) {
            suspenseBoundary.flags |= ShouldCapture;
            const isSuspenseyResource = wakeable === noopSuspenseyCommitThenable;
            if (isSuspenseyResource) {
              suspenseBoundary.flags |= ScheduleRetry;
            } else {
              const offscreenQueue: OffscreenQueue | null = (suspenseBoundary.updateQueue: any);
              if (offscreenQueue === null) {
                suspenseBoundary.updateQueue = {
                  transitions: null,
                  markerInstances: null,
                  retryQueue: new Set([wakeable]),
                };
              } else {
                const retryQueue = offscreenQueue.retryQueue;
                if (retryQueue === null) {
                  offscreenQueue.retryQueue = new Set([wakeable]);
                } else {
                  retryQueue.add(wakeable);
                }
              }
              attachPingListener(root, wakeable, rootRenderLanes);
            }
            return false;
          }
        }
      }
      } else {
      // 没有找到 Suspense 边界
      if (disableLegacyMode || root.tag === ConcurrentRoot) {
        // 并发根，允许挂起
        attachPingListener(root, wakeable, rootRenderLanes);
        renderDidSuspendDelayIfPossible();
        return false;
      } else {
        // Legacy 根，挂起是错误
        value = new Error(
          'A component suspended while responding to synchronous input. This ' +
            'will cause the UI to be replaced with a loading indicator. To ' +
            'fix, updates that suspend should be wrapped with startTransition.',
        );
      }
    }
  }

  // 常规错误处理，向上遍历查找错误边界
  if (returnFiber === null) {
    // 没有父节点，根节点出错，返回 true 触发致命错误
    return true;
  }

  const errorInfo = createCapturedValueAtFiber(value, sourceFiber);
  let workInProgress: Fiber = returnFiber;
  do {
    switch (workInProgress.tag) {
      case HostRoot: {
        // 根节点，创建错误更新
        workInProgress.flags |= ShouldCapture;
        const lane = pickArbitraryLane(rootRenderLanes);
        workInProgress.lanes = mergeLanes(workInProgress.lanes, lane);
        const update = createRootErrorUpdate(workInProgress.stateNode, errorInfo, lane);
        enqueueCapturedUpdate(workInProgress, update);
        return false;
      }
      case ClassComponent: {
        // 类组件，检查是否是错误边界
        const ctor = workInProgress.type;
        const instance = workInProgress.stateNode;
        if (
          (workInProgress.flags & DidCapture) === NoFlags &&
          (typeof ctor.getDerivedStateFromError === 'function' ||
            (instance !== null &&
              typeof instance.componentDidCatch === 'function' &&
              !isAlreadyFailedLegacyErrorBoundary(instance)))
        ) {
          workInProgress.flags |= ShouldCapture;
          const lane = pickArbitraryLane(rootRenderLanes);
          workInProgress.lanes = mergeLanes(workInProgress.lanes, lane);
          const update = createClassErrorUpdate(lane);
          initializeClassErrorUpdate(update, root, workInProgress, errorInfo);
          enqueueCapturedUpdate(workInProgress, update);
          return false;
        }
        break;
      }
      case OffscreenComponent: {
        // Offscreen 组件，标记 ShouldCapture
        const offscreenState: OffscreenState | null = (workInProgress.memoizedState: any);
        if (offscreenState !== null) {
          workInProgress.flags |= ShouldCapture;
          return false;
        }
        break;
      }
    }
    workInProgress = workInProgress.return;
  } while (workInProgress !== null);

  return false;
}
```

函数首先标记源 fiber 未完成，然后检查抛出的值是否是 wakeable（Promise）。

如果是 wakeable，获取最近的 Suspense 边界，根据边界类型进行处理：对于 Suspense 组件，标记边界应该捕获，将 wakeable 添加到重试队列，并在并发模式下附加 ping 监听器。对于 Offscreen 组件，类似处理但使用不同的队列结构。

如果没有找到 Suspense 边界，在并发根中允许挂起，在 Legacy 根中则视为错误。

如果不是 wakeable，则作为常规错误处理，向上遍历查找错误边界（HostRoot、ClassComponent 或 OffscreenComponent），找到后创建错误更新并返回 false。

![20260115221233](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115221233.png)

`throwException` 是异常处理的核心函数，它根据异常类型（wakeable 或常规错误）采取不同的处理策略。

对于 wakeable（Promise），函数会找到最近的 Suspense 边界，标记边界应该捕获（设置 `ShouldCapture` 标志），并将 wakeable 添加到重试队列。在并发模式下还会附加 ping 监听器，以便在 Promise 解析时触发重试。如果是 Suspense 边界，会根据是否在 shell 中决定延迟提交还是通知工作循环。如果是 Offscreen 边界，会标记 `ShouldCapture` 并添加到 Offscreen 队列。

对于常规错误，函数会向上遍历 fiber 树查找错误边界（HostRoot、ClassComponent 或 OffscreenComponent），找到后创建错误更新进行处理。

这个函数确保了异常能够被正确地传播到最近的边界进行处理，无论是 Suspense 边界还是错误边界。

### markSuspenseBoundaryShouldCapture

`markSuspenseBoundaryShouldCapture` 函数用于标记 Suspense 边界应该捕获异常，设置 `ShouldCapture` 标志并更新 lanes。

```ts
function markSuspenseBoundaryShouldCapture(
  suspenseBoundary: Fiber,
  returnFiber: Fiber | null,
  sourceFiber: Fiber,
  root: FiberRoot,
  rootRenderLanes: Lanes
): Fiber | null {
  // 标记 Suspense 边界应该捕获
  suspenseBoundary.flags |= ShouldCapture;
  // 更新 lanes
  suspenseBoundary.lanes = rootRenderLanes;
  return suspenseBoundary;
}
```

函数很简单，它给 Suspense 边界设置 `ShouldCapture` 标志，表示这个边界应该捕获异常并显示 fallback。同时更新边界的 lanes，确保边界会在正确的优先级下重新渲染。

![20260115221302](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115221302.png)
`markSuspenseBoundaryShouldCapture` 是一个简单的辅助函数，用于标记 Suspense 边界应该捕获异常。设置 `ShouldCapture` 标志后，边界会在后续的渲染中显示 fallback 而不是 primary 内容。

### attachPingListener

`attachPingListener` 函数用于给 Promise 附加 ping 监听器，当 Promise 解析时会调用 `pingSuspendedRoot` 触发重试。这个函数使用缓存机制确保同一个 Promise 的同一个 lane 只附加一个监听器。

```ts
export function attachPingListener(
  root: FiberRoot,
  wakeable: Wakeable,
  lanes: Lanes
) {
  // 获取或创建 ping 缓存
  let pingCache = root.pingCache;
  let threadIDs;
  if (pingCache === null) {
    // 创建新的缓存
    pingCache = root.pingCache = new PossiblyWeakMap();
    threadIDs = new Set<mixed>();
    pingCache.set(wakeable, threadIDs);
  } else {
    // 从缓存中获取 threadIDs
    threadIDs = pingCache.get(wakeable);
    if (threadIDs === undefined) {
      threadIDs = new Set();
      pingCache.set(wakeable, threadIDs);
    }
  }

  // 检查是否已经为这个 lane 附加了监听器
  if (!threadIDs.has(lanes)) {
    workInProgressRootDidAttachPingListener = true;
    // 添加 lane 到 threadIDs
    threadIDs.add(lanes);
    // 创建 ping 回调
    const ping = pingSuspendedRoot.bind(null, root, wakeable, lanes);
    // 给 Promise 附加 then 回调
    wakeable.then(ping, ping);
  }
}
```

函数首先获取或创建 ping 缓存，缓存使用 WeakMap 结构，key 是 wakeable（Promise），value 是 Set，存储已经附加监听器的 lanes。如果缓存中没有这个 wakeable，创建新的 Set。

然后检查是否已经为这个 lane 附加了监听器。如果没有，标记已附加监听器，将 lane 添加到 Set 中，创建 ping 回调（绑定 `pingSuspendedRoot`），最后给 Promise 附加 then 回调。

这样当 Promise 解析时，会调用 `pingSuspendedRoot` 触发重试。

![20260115221325](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115221325.png)

`attachPingListener` 使用缓存机制确保同一个 Promise 的同一个 lane 只附加一个监听器，避免重复触发重试。当 Promise 解析时，会调用 `pingSuspendedRoot` 触发 Suspense 边界的重试，从而重新渲染 primary 内容。这个机制确保了 Suspense 能够在数据加载完成后自动恢复渲染。

### pingSuspendedRoot

`pingSuspendedRoot` 函数在 promise 解析时被调用，用于触发 Suspense 边界的重试。这个函数会清理缓存、标记 pinged lanes，并根据当前渲染状态决定是立即重启渲染还是延迟重启。

```ts
function pingSuspendedRoot(
  root: FiberRoot,
  wakeable: Wakeable,
  pingedLanes: Lanes
) {
  // 删除缓存的 promise，因为已经解析，不会再抛出
  const pingCache = root.pingCache;
  if (pingCache !== null) {
    pingCache.delete(wakeable);
  }

  // 将 lanes 合并到 root.pingedLanes
  markRootPinged(root, pingedLanes);

  // 检查是否在渲染阶段且优先级匹配
  if (
    workInProgressRoot === root &&
    isSubsetOfLanes(workInProgressRootRenderLanes, pingedLanes)
  ) {
    // 收到与当前渲染优先级相同的 ping，可能需要重新启动渲染

    // 如果是延迟暂停或重试，可以立即重启
    if (
      workInProgressRootExitStatus === RootSuspendedWithDelay ||
      (workInProgressRootExitStatus === RootSuspended &&
        includesOnlyRetries(workInProgressRootRenderLanes) &&
        now() - globalMostRecentFallbackTime < FALLBACK_THROTTLE_MS)
    ) {
      // 不在渲染阶段时，放弃之前的渲染，重新生成 workInProgress
      if ((executionContext & RenderContext) === NoContext) {
        prepareFreshStack(root, NoLanes);
      }
    } else {
      // 不能立即重启，合并 pingedLanes，等待后续机会
      workInProgressRootPingedLanes = mergeLanes(
        workInProgressRootPingedLanes,
        pingedLanes
      );
    }
  }

  // 调度更新
  ensureRootIsScheduled(root);
}
```

函数首先删除缓存的 Promise，因为已经解析不会再抛出。然后将 lanes 合并到 `root.pingedLanes`，标记这些 lanes 已经被 ping。

接下来检查是否在渲染阶段且优先级匹配。如果是延迟暂停或重试状态，且不在渲染阶段，会立即放弃之前的渲染并重新生成 workInProgress。否则，将 pingedLanes 合并到 `workInProgressRootPingedLanes`，等待后续机会重启。

最后调用 `ensureRootIsScheduled` 调度更新，触发 Suspense 边界重新渲染。

![20260115221352](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115221352.png)

`pingSuspendedRoot` 是 Suspense 恢复阶段的关键函数，它在 promise 解析时被调用，负责清理缓存、标记 pinged lanes，并根据当前渲染状态决定是立即重启渲染还是延迟重启。最终通过调度更新触发 Suspense 边界重新渲染，从而将 fallback 替换为 primary 内容。

### unwindUnitOfWork

`unwindUnitOfWork` 函数用于展开未完成的工作单元，向上遍历 fiber 树找到最近的边界（Suspense 或错误边界）。这个函数是异常处理的关键，它通过不断向上遍历直到找到能够处理异常的边界。

```ts
function unwindUnitOfWork(unitOfWork: Fiber, skipSiblings: boolean): void {
  let incompleteWork: Fiber = unitOfWork;
  do {
    // 获取当前 fiber 的 alternate
    const current = incompleteWork.alternate;

    // 展开工作，检查是否是边界
    const next = unwindWork(current, incompleteWork, entangledRenderLanes);

    if (next !== null) {
      // 找到了可以处理异常的边界，重新进入 begin 阶段
      // 清除非 host effect 的标志
      next.flags &= HostEffectMask;
      workInProgress = next;
      return;
    }

    // 继续向上展开，直到找到边界或根节点
    const returnFiber = incompleteWork.return;
    if (returnFiber !== null) {
      // 标记父 fiber 为未完成，清除子树标志
      returnFiber.flags |= Incomplete;
      returnFiber.subtreeFlags = NoFlags;
      returnFiber.deletions = null;
    }

    // 如果不跳过兄弟节点，尝试处理兄弟节点
    if (!skipSiblings) {
      const siblingFiber = incompleteWork.sibling;
      if (siblingFiber !== null) {
        // 返回兄弟节点，继续工作循环
        workInProgress = siblingFiber;
        return;
      }
    }

    // 否则，继续向上遍历到父节点
    incompleteWork = returnFiber;
    workInProgress = incompleteWork;
  } while (incompleteWork !== null);

  // 已经展开到根节点
  workInProgressRootExitStatus = RootSuspendedAtTheShell;
  workInProgress = null;
}
```

函数从 `unitOfWork` 开始，不断向上遍历 fiber 树。对于每个 fiber，调用 `unwindWork` 检查是否是边界。

如果 `unwindWork` 返回非 null（找到了边界），清除非 host effect 的标志，设置 `workInProgress` 为边界并返回，这样后续会重新进入 begin 阶段处理边界。

如果没有找到边界，继续向上遍历：标记父 fiber 为未完成，清除子树标志和删除列表。如果不跳过兄弟节点且有兄弟节点，返回兄弟节点继续处理。否则继续向上遍历到父节点。

如果遍历到根节点还没找到边界，设置退出状态为 `RootSuspendedAtTheShell` 并清空 `workInProgress`。

`unwindUnitOfWork` 是展开工作循环的核心函数，它通过不断向上遍历 fiber 树找到最近的边界。当找到边界时，会重新进入 begin 阶段处理边界；如果没有找到边界且不跳过兄弟节点，会尝试处理兄弟节点；如果遍历到根节点还没找到边界，会设置退出状态表示在 shell 中挂起。这个函数确保了异常能够被正确地传播到最近的边界进行处理。

### unwindWork

`unwindWork` 函数在展开过程中检查当前 fiber 是否是 Suspense 边界。如果 fiber 是 Suspense 组件且具有 `ShouldCapture` 标志，说明这个边界应该捕获异常，将标志改为 `DidCapture` 并返回该 fiber。

```ts
function unwindWork(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes
): Fiber | null {
  const flags = workInProgress.flags;

  switch (workInProgress.tag) {
    case SuspenseComponent: {
      if (flags & ShouldCapture) {
        // 如果有 ShouldCapture 标志，移除它并设置 DidCapture 标志
        workInProgress.flags = (flags & ~ShouldCapture) | DidCapture;
        return workInProgress;
      }
      return null;
    }
    // ... 其他组件类型
  }

  return null;
}
```

函数检查当前 fiber 的类型，如果是 `SuspenseComponent` 且具有 `ShouldCapture` 标志，说明这个 Suspense 边界应该捕获异常。移除 `ShouldCapture` 标志并设置 `DidCapture` 标志，然后返回该 fiber，这样 `unwindUnitOfWork` 就知道找到了边界。如果没有找到边界，返回 null，继续向上遍历。

![20260115221421](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115221421.png)

`unwindWork` 是展开过程中的检查函数，它检查当前 fiber 是否是 Suspense 边界且应该捕获异常。如果找到这样的边界，会设置 `DidCapture` 标志并返回该 fiber，这样 `unwindUnitOfWork` 就知道找到了边界，可以重新进入 begin 阶段处理边界并显示 fallback。

## 总结

Suspense 通过异常处理和边界捕获机制实现异步数据加载。整个流程分为挂起和恢复两个阶段。

![20260115222119](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115222119.png)

### 挂起阶段

当 React 渲染到 Suspense 节点时，会将 Suspense 边界保存到全局变量 `suspenseHandlerStackCursor.current` 中，然后将子节点包装成 OffscreenComponent 生成 fiber，继续向下渲染。

当执行到函数组件中使用 `use` hook 时，如果 Promise 尚未完成，`use` 会将 Promise 保存在全局变量中，然后抛出 `SuspenseException`。这个异常会被 `renderRootSync` 中的 `catch` 捕获，执行 `handleThrow` 函数设置 `workInProgressSuspendedReason`。

在 `renderRootSync` 的循环中，通过判断 `workInProgressSuspendedReason` 执行 `throwAndUnwindWorkLoop`。这个函数完成两个关键任务：

1. throwException：找到最近的 Suspense 边界，给它打上 `ShouldCapture` 标志，将 Promise 添加到 `updateQueue` 中，然后执行 `attachPingListener` 缓存 Promise 并监听 Promise 状态变化。

2. unwindUnitOfWork：从当前抛出异常的 fiber 向上遍历，找到最近的 Suspense 边界，将 `ShouldCapture` 改为 `DidCapture`，将沿途的所有 fiber 都打上 `Incomplete` 标志，并清空 `subtreeFlags` 和 `deletions`，最后将 `workInProgress` 设置为 Suspense 边界。

展开完成后，重新进入工作循环，从 Suspense 节点重新开始渲染。在 `beginWork` 中再次回到 `updateSuspenseComponent`，此时由于 `DidCapture` 标志的存在，会重新生成子节点 fiber 和 fallback fiber，将 fallback fiber 返回作为下一次 `beginWork` 处理的节点。经过完整的 render 和 commit 阶段后，fallback 内容渲染到页面上。

### 恢复阶段

当 Promise 解析后，在下一个事件循环中，`promise.then` 会触发，调用 `pingSuspendedRoot` 函数。这个函数会删除缓存的 Promise，将 lanes 合并到 `root.pingedLanes`，然后调度一个更新。

当更新执行时，Suspense 会重新渲染。此时 Promise 已经解析，可以直接渲染 primary 内容，从而将 fallback 替换为正常子节点。

通过这种机制，Suspense 实现了声明式的异步数据加载，让开发者无需手动管理 loading 状态，React 会自动处理异步加载和 UI 切换。


## 学习导航

- 上一篇：[23. useTransition 源码详解](23-useTransition-源码详解.md)
- 下一篇：[25. context 源码详解](25-context-源码详解.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
