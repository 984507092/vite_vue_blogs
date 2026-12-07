---
title: "useEffect 源码解析"
description: "React 源码系列第 17 篇：useEffect 源码解析。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/17. useEffect 源码解析.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useEffect 源码解析

<MechanismDiagram id="react-commit-effect-phases" title="React提交：DOM、ref与不同Effect" />

**读图：** 左列给出本系列 React18 模型的 before-mutation、mutation、layout 与后续 passive 处理。Mutation 对可见宿主树应用变化，并处理对应清理；layout 阶段运行布局类 setup 与相关 ref 挂接。右侧强调 insertion effect 在变更相关处理中工作，不能依赖整个DOM或ref已经就绪；passive effect 可在不同调度条件下于绘制前执行，不能把本文中“绘制后”的简化描述当作保证。浏览器是否获得绘制机会由宿主和工作负载共同决定。

> **来源说明**：本页整理自用户提供的本地资料「17. useEffect 源码解析.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在前面的文章中，我们深入探讨了 Fiber 树的构建过程（beginWork 和 completeWork）以及时间切片机制。现在让我们将目光转向 React Hooks 的核心之一——`useEffect`。这个 Hook 让我们能够在函数组件中处理副作用，但它的实现机制远比表面看起来复杂。

本文将深入剖析 `useEffect` 的完整实现流程，从数据结构到执行时机，从 mount 阶段到 update 阶段，从 render 阶段到 commit 阶段。在开始之前，我们需要先理解一个关键概念：`memoizedState`。

## memoizedState：Hooks 的存储基础

在函数组件中，所有的 Hooks 都存储在 Fiber 节点的 `memoizedState` 属性上。这是一个链表结构，每个 Hook 对应链表中的一个节点。

```ts
// react-reconciler/src/ReactFiberHooks.js

export type Hook = {|
  memoizedState: any, // 存储的内容取决于 Hook 类型（状态值、Effect 对象等）
  baseState: any, // 基础状态（用于更新计算）
  baseQueue: Update<any, any> | null, // 基础更新队列
  queue: any, // 更新队列（useState 等有状态 Hook 使用）
  next: Hook | null, // 指向下一个 Hook（形成链表）
|};
```

![20260104100829](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260104100829.png)

从图中可以清楚地看到，`fiber.memoizedState` 作为链表的头指针，指向第一个 Hook 节点。每个 Hook 节点通过 `next` 指针串联成单向链表，最后一个节点的 `next` 指向 `null`。关键点在于，每个 Hook 节点的 `memoizedState` 字段存储的内容会根据不同的 Hook 类型而不同：

- useState：存储状态值（如 `0`、`'hello'`）
- useEffect/useLayoutEffect：存储 Effect 对象
- useRef：存储 `{ current: value }` 对象
- useMemo/useCallback：存储缓存的值或函数

当我们调用多个 Hooks 时，它们会按照调用顺序形成一个链表：

```jsx
import React, { useEffect, useState, useLayoutEffect } from "react";

const App = () => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    console.log(1);
  }, []);

  useLayoutEffect(() => {
    console.log(3);
  }, []);

  useEffect(() => {
    console.log(2);
  }, [count]);

  return <div>1</div>;
};

export default App;
```

对应的 Fiber 节点上的 `memoizedState` 链表结构如下：

![20260103102908](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260103102908.png)

这个链表结构保证了 Hooks 的调用顺序在每次渲染时都保持一致，这也是为什么 React 要求 Hooks 必须在组件的顶层调用，不能在条件语句或循环中使用。如果 Hooks 的调用顺序发生变化，React 就无法正确地将新的 Hook 与旧的 Hook 对应起来，导致状态错乱。

## 术语与数据结构

在深入源码之前，我们需要先理解 React 内部使用的术语，它们与官方文档中的命名有所不同。

### create 函数与 destroy 函数

在官方文档中，我们传递给 `useEffect` 的第一个参数被称为 `setup` 函数，而它返回的清理函数被称为 `cleanup` 函数。但在 React 源码中，它们有不同的命名：

```jsx
// 官方文档的术语
useEffect(function setup() {
  console.log("组件挂载或更新");

  return function cleanup() {
    console.log("组件卸载或下次更新前清理");
  };
}, []);
```

在源码中，这两个函数被称为：

- `setup` 函数 → `create` 函数
- `cleanup` 函数 → `destroy` 函数

我们可以从 `useEffect` 的源码实现中看到这一点：

```ts
// react-reconciler/src/ReactFiberHooks.js

function mountEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  return mountEffectImpl(
    PassiveEffect | PassiveStaticEffect,
    Passive,
    create, // 第一个参数命名为 create
    deps
  );
}

function updateEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  return updateEffectImpl(PassiveEffect, Passive, create, deps);
}
```

从源码中可以看到，`mountEffect` 和 `updateEffect` 的核心逻辑非常简洁，它们只是调用对应的 `Impl` 函数，并传入：

- `PassiveEffect | PassiveStaticEffect`：effect 的 flags 标记
- `Passive`：hook 的 flags 标记（区分 useEffect 和 useLayoutEffect）
- `create`：用户传入的 effect 函数
- `deps`：依赖项数组

在 commit 阶段执行 effect 时，也能看到 `destroy` 的命名：

```ts
function commitHookEffectListMount(flags: HookFlags, finishedWork: Fiber) {
  const updateQueue: FunctionComponentUpdateQueue | null =
    finishedWork.updateQueue;
  const lastEffect = updateQueue !== null ? updateQueue.lastEffect : null;

  if (lastEffect !== null) {
    const firstEffect = lastEffect.next;
    let effect = firstEffect;
    do {
      if ((effect.tag & flags) === flags) {
        // 执行 create 函数，返回值（destroy 函数）赋给 effect.destroy
        const create = effect.create;
        effect.destroy = create();
      }
      effect = effect.next;
    } while (effect !== firstEffect);
  }
}
```

这个函数的核心流程非常简洁：

1. 获取 effect 链表：从 `fiber.updateQueue` 中获取 effect 环形链表
2. 遍历链表：使用 `do...while` 循环遍历，从 `firstEffect` 开始，直到回到起点
3. tag 匹配：使用位运算 `(effect.tag & flags) === flags` 检查是否需要执行
4. 执行 create：调用 `effect.create()`，返回的 destroy 函数保存到 `effect.destroy`，在下次更新或卸载时会被调用

在生产环境中，React 会移除所有的开发模式检查和性能分析代码，只保留这个核心的执行逻辑，确保运行时的高效性。

本文将沿用源码中的术语，即 `create` 函数和 `destroy` 函数。

### Effect 对象的数据结构

`useEffect` 和 `useLayoutEffect` 虽然功能不同，但它们共用同一套数据结构来存储 effect 信息。每个 effect 对象包含以下属性：

```ts
// react-reconciler/src/ReactFiberHooks.js

type Effect = {
  tag: HookFlags; // effect 的类型标记（使用位运算组合）
  create: () => (() => void) | void; // create 函数
  destroy: (() => void) | void; // destroy 函数（create 的返回值）
  deps: Array<mixed> | null; // 依赖项数组
  next: Effect | null; // 指向下一个 effect（形成循环链表）
};
```

需要特别注意的是，`effect` 对象通过 `next` 指针形成的不是普通链表，而是一个循环链表——链表的最后一个节点的 `next` 指向第一个节点。这种设计在 `pushEffect` 函数中实现：

```ts
function pushEffect(tag, create, destroy, deps) {
  const effect = {
    tag,
    create,
    destroy,
    deps,
    // Circular
    next: null,
  };

  let componentUpdateQueue = currentlyRenderingFiber.updateQueue;

  if (componentUpdateQueue === null) {
    // 第一个 effect，自己指向自己形成循环
    componentUpdateQueue = createFunctionComponentUpdateQueue();
    currentlyRenderingFiber.updateQueue = componentUpdateQueue;
    componentUpdateQueue.lastEffect = effect.next = effect;
  } else {
    // 插入到循环链表中
    const lastEffect = componentUpdateQueue.lastEffect;
    if (lastEffect === null) {
      componentUpdateQueue.lastEffect = effect.next = effect;
    } else {
      const firstEffect = lastEffect.next;
      lastEffect.next = effect;
      effect.next = firstEffect; // 形成循环
      componentUpdateQueue.lastEffect = effect;
    }
  }

  return effect;
}
```

假设我们有这样的代码：

```jsx
function App() {
  // effect1
  useEffect(function log1() {
    console.log("App component Updated1!");
  });

  // effect2
  useEffect(function log2() {
    console.log("App component Updated2");
  });

  // effect3
  useEffect(function log3() {
    console.log("App component Updated3!");
  });

  return <div>hello world</div>;
}
```

这三个 `useEffect` 会形成如下的循环链表结构：

![20260104190545](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260104190545.png)

`fiber.updateQueue.lastEffect` 会指向链表的最后一个 effect（effect3），而 `lastEffect.next` 指向第一个 effect（effect1），形成循环。

### Hook 对象与 Effect 对象的关系

在 React 的 Hook 架构中，每个 Hook 函数（如 `useState`、`useEffect`）都对应一个 Hook 对象。Hook 对象的 `memoizedState` 字段用于存储该 Hook 的状态数据。

对于 `useEffect` 来说，它的 Hook 对象的 `memoizedState` 存储的就是上面提到的 Effect 对象。这一点在源码中可以清楚地看到：

```ts
function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
  const hook = mountWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  currentlyRenderingFiber.flags |= fiberFlags;

  // hook.memoizedState 存储的是 pushEffect 返回的 effect 对象
  hook.memoizedState = pushEffect(
    HasEffect | hookFlags,
    create,
    undefined,
    nextDeps
  );
}

function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
  const hook = updateWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  let destroy = undefined;

  if (currentHook !== null) {
    const prevEffect = currentHook.memoizedState;
    destroy = prevEffect.destroy;
    // ...
  }

  currentlyRenderingFiber.flags |= fiberFlags;

  // hook.memoizedState 存储的是 pushEffect 返回的 effect 对象
  hook.memoizedState = pushEffect(
    HasEffect | hookFlags,
    create,
    destroy,
    nextDeps
  );
}
```

这与 `useState` 不同——`useState` 的 `hook.memoizedState` 存储的是状态值本身（如数字、字符串、对象等），而 `useEffect` 的 `hook.memoizedState` 存储的是 Effect 对象。

因此，对于 `useEffect` 来说：

- Hook 对象存在于 `fiber.memoizedState` 链表中

- Hook 对象的 `memoizedState` 字段指向 Effect 对象

- Effect 对象同时存在于 `fiber.updateQueue` 的循环链表中

### Effect 标记（tag）

`tag` 字段使用位运算来标记 effect 的类型和执行阶段：

```ts
// react-reconciler/src/ReactHookEffectTags.js

export type HookFlags = number;

export const NoFlags = /*   */ 0b0000; // 无标记

// 表示 effect 是否需要触发
export const HasEffect = /* */ 0b0001;

// 表示 effect（非清理函数）触发的阶段
export const Insertion = /*  */ 0b0010; // DOM 插入阶段
export const Layout = /*    */ 0b0100; // 布局阶段（useLayoutEffect）
export const Passive = /*   */ 0b1000; // 被动阶段（useEffect）
```

这些标记通过位运算进行组合使用，例如：

- `useEffect`：`tag = HasEffect | Passive`（0b1001），表示需要在 Passive 阶段执行

- `useLayoutEffect`：`tag = HasEffect | Layout`（0b0101），表示需要在 Layout 阶段执行

- 依赖未变化的 effect：`tag = Passive`（0b1000），只标记阶段，不包含 `HasEffect`，因此不会执行

### 完整的存储结构

在实际应用中，effect 的存储涉及两个层面：

1. Hook 对象层面：每个 `useEffect`、`useLayoutEffect` 对应的 Hook 对象的 `memoizedState` 指向一个 Effect 对象

2. Fiber 节点层面：所有的 Effect 对象被收集到 `fiber.updateQueue` 形成循环链表

为了清晰展示这种双重存储结构，我们看一个综合示例：

```jsx
import React, { useEffect, useState, useLayoutEffect } from "react";

const App = () => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    console.log(1);
  }, []);

  useLayoutEffect(() => {
    console.log(3);
  }, []);

  useEffect(() => {
    console.log(2);
  }, [count]);

  return <div>1</div>;
};

export default App;
```

这段代码包含了 4 个 Hooks：1 个 `useState`、2 个 `useEffect` 和 1 个 `useLayoutEffect`。为了观察它们在 Fiber 节点上的存储结构，我们可以在 React 源码的 `react-reconciler/src/ReactFiberCommitWork.old.js` 文件中，找到 `commitHookEffectListMount` 函数并添加打印语句：

```typescript
function commitHookEffectListMount(flags: HookFlags, finishedWork: Fiber) {
  const updateQueue: FunctionComponentUpdateQueue | null =
    finishedWork.updateQueue;
  const lastEffect = updateQueue !== null ? updateQueue.lastEffect : null;

  // 添加打印
  console.log("finishedWork:", finishedWork);

  if (lastEffect !== null) {
    const firstEffect = lastEffect.next;
    let effect = firstEffect;
    do {
      if ((effect.tag & flags) === flags) {
        const create = effect.create;
        effect.destroy = create();
      }
      effect = effect.next;
    } while (effect !== firstEffect);
  }
}
```

运行项目后，在浏览器控制台展开打印的 Fiber 节点，可以看到完整的存储结构。

![20260105101408](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260105101408.png)

从第一张图可以看到 `fiber.memoizedState` 的 Hook 链表：`useState` Hook 的 `memoizedState` 直接存储状态值 `0`，而后面三个 Effect Hook 的 `memoizedState` 都存储完整的 Effect 对象（包含 `tag: 5`、`create`、`destroy`、`deps` 等字段）。这些 Hook 节点通过 `next` 指针串联成单向链表，最后一个节点的 `next` 为 `null`。

![20260105101057](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260105101057.png)

第二张图展示了 `fiber.updateQueue` 中的 Effect 循环链表。这个链表只包含 Effect 类型的 Hooks，`useState` 被排除在外。`updateQueue.lastEffect` 指向最后一个 Effect 节点，通过 `lastEffect.next` 可以立即访问第一个 Effect。循环链表的设计让 React 能在 O(1) 时间内访问链表头尾，便于插入和遍历。

为了更直观地观察 Effect 循环链表的完整结构和状态更新后的变化，我们可以给代码添加一个点击事件：

```jsx
import React, { useEffect, useState, useLayoutEffect } from "react";

const App = () => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    console.log(1);
  }, []);

  useLayoutEffect(() => {
    console.log(3);
  }, []);

  useEffect(() => {
    console.log(2);
  }, [count]);

  return <div onClick={() => setCount(10)}>1</div>;
};

export default App;
```

点击 div 触发 `setCount(10)` 后，再次在控制台查看 Fiber 节点，可以看到更详细的 Effect 循环链表结构：

![20260105103707](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260105103707.png)

点击后的控制台输出显示，`updateQueue.lastEffect` 指向最后一个 Effect，其 `deps` 已从 `[]` 更新为 `[10]`，反映了 `count` 状态的变化。循环链表的完整结构如下图所示：

![20260105201237](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260105201237.png)

图中展示了完整的循环链表：Effect3 -> Effect1 -> Effect2 -> Effect3。不同的 `tag` 值反映了 effect 的类型和执行状态：`tag: 9`（`0b1001`）表示 `HasEffect | Passive`（useEffect 需要执行），`tag: 4`（`0b0100`）表示 `Layout`（useLayoutEffect）。由于第二个 useEffect 的依赖 `count` 发生变化，React 为它添加了 `HasEffect` 标志，使其 `tag` 为 `9`。而依赖未变化的前两个 effect 的 `tag` 不包含 `HasEffect`，因此不会重新执行。

这种双重存储设计体现了 React 的架构智慧。render 阶段需要按顺序处理所有 Hooks，遍历 `fiber.memoizedState` 的 Hook 链表可以检查每个 Effect 的 `deps` 是否变化，并添加 `HasEffect` 标记。commit 阶段只需执行标记了 `HasEffect` 的 effect，遍历 `fiber.updateQueue` 的 Effect 循环链表更高效，因为它只包含 Effect 类型的 Hooks，避免了遍历 `useState` 等无关节点。Hook 链表保证调用顺序一致性，Effect 循环链表优化 commit 阶段性能，两者各司其职，既保证正确性又兼顾性能。

## useEffect 什么时候、在哪里被调用？

要搞清楚 `useEffect` 何时被调用，首先需要理解一个关键事实：`useEffect` 这个 Hook 函数是在我们编写的函数组件（function component）中被调用的。而函数组件本质上就是一个普通的 JavaScript 函数。因此，问题的核心转化为：我们用户定义的函数组件是在哪里、什么时候被 React 调用的？

无论是首次挂载（mount）还是更新（update），React 应用都会经历两个核心阶段：render 阶段负责构建 Fiber 树、执行 reconciliation 对比、标记副作用；commit 阶段负责将副作用应用到真实 DOM、执行生命周期和 effect。render 阶段的核心目标之一是在 reconciliation 流程中构建一棵全新的 Fiber 树，通过对比新旧两棵 Fiber 树，React 会找出需要更新的 Fiber 节点，并为这些节点打上 `flags`（副作用标记）。

构建全新的 Fiber 树是一个自上而下的深度优先遍历过程。这个过程可以用一个核心公式概括：`workInProgress + nextChildren = nextWorkInProgress`。在特定时刻，React 会执行以下步骤：给定一个当前的 `workInProgress` Fiber 节点，计算出用于创建下一个子 Fiber 节点的原始物料 `nextChildren`，将 `nextChildren` 输入到 reconciliation 流程中，reconciliation 流程返回一个新的子 Fiber 节点 `child`，最后将新的子 Fiber 节点与 `workInProgress` 建立父子关系。

这个过程就是对当前 `workInProgress` 执行 begin work 的过程。关键在于，不同类型的组件，计算 `nextChildren` 的方式完全不同：

![20260105203042](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260105203042.png)

从上图可以看出，对于函数组件类型的 Fiber 节点，计算 `nextChildren` 的公式是 `nextChildren = workInProgress.type()`。这里的关键点在于理解 `workInProgress.type` 是什么。熟悉 Fiber 节点创建过程的开发者都知道：Fiber 节点的 `type` 属性来自于对应 React Element 的 `type` 属性，而 React Element 的 `type` 属性对于函数组件来说，就是函数组件本身。因此，`workInProgress.type` 就是我们用户定义的函数组件函数。

举个例子：

```javascript
// 我们定义的函数组件
function App() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    console.log("effect executed");
  }, [count]);

  return <div>{count}</div>;
}

// 对应的 React Element
const element = <App />;
// 等价于：React.createElement(App)
// element.type === App（函数本身）

// 对应的 Fiber 节点
const fiber = {
  type: App, // 就是上面的函数组件
  // ... 其他属性
};

// 在 begin work 阶段
const nextChildren = fiber.type(); // 相当于调用 App()
```

当 `workInProgress.type()` 被执行时，实际上就是在调用我们定义的 `App` 函数。在这个函数执行的过程中，所有的 Hook 调用（包括 `useState`、`useEffect` 等）都会被依次执行。

需要特别注意的是，在调用所有 Hook 函数的时候，函数组件对应的 Fiber 节点已经存在了。这个 Fiber 节点是在上一轮的 begin work 阶段被创建出来的。完整的时序是：上一轮 begin work 为函数组件创建对应的 Fiber 节点，本轮 begin work 对这个 Fiber 节点执行 `workInProgress.type()` 调用函数组件，函数组件执行时依次调用内部的所有 Hooks（useState、useEffect 等），Hooks 执行时在 `fiber.memoizedState` 上构建 Hook 链表、在 `fiber.updateQueue` 上构建 Effect 循环链表，函数组件返回 React Element 作为 `nextChildren`，最后将 `nextChildren` 输入到 reconciliation 流程创建子 Fiber 节点。

综上所述，`useEffect` 以及所有其他 Hooks 的调用时机是：在 render 阶段中，对函数组件所对应的 Fiber 节点执行 begin work 的子阶段。更准确地说，是在执行 `workInProgress.type()` 这行代码时，作为函数组件内部逻辑的一部分被调用。

理解了 `useEffect` 何时被调用后，我们还需要区分 `useEffect` 的两个执行时机。`useEffect` 的执行分为两个主要阶段：render 阶段和 commit 阶段。

## useEffect 执行流程

我们都知道，每个 Hook 函数都会依次经历两个阶段，它们分别是：

1. mount 阶段
2. update 阶段

它们的流程图如下所示：

![20260109231839](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109231839.png)

在 render 阶段，React 会创建或更新 effect 链表，但不会执行 effect 的回调函数。真正的执行发生在 commit 阶段，其中 `useLayoutEffect` 在 layout 阶段同步执行，`useEffect` 则通过 Scheduler 异步调度执行。

### mount 阶段：首次渲染

当组件首次渲染时，调用 `useEffect` 会进入 mount 流程。这个阶段的核心任务是创建 Hook 对象和 Effect 对象，并将它们正确地链接到 Fiber 节点上。所有涉及的函数源码都在 `react-reconciler/src/ReactFiberHooks.old.js` 文件中。

mount 阶段的完整流程如下图所示：

![20260106223910](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260106223910.png)

整个 mount 过程可以清晰地分为五个步骤，每个步骤都有明确的职责：

步骤 1 和步骤 2 负责 Hook 对象的创建和链接。`mountWorkInProgressHook` 函数先创建一个全新的 Hook 对象，然后将其追加到 `fiber.memoizedState` 链表的尾部。这个链表维护了组件中所有 Hooks 的调用顺序。

步骤 3 和步骤 4 负责 Effect 对象的创建和链接。`pushEffect` 函数创建一个全新的 Effect 对象，包含 `tag`、`create`、`destroy`、`deps` 等核心字段，然后将其插入到 `fiber.updateQueue` 的环形链表中。这个环形链表专门用于 commit 阶段批量执行副作用。

步骤 5 是建立关联的关键步骤。通过 `hook.memoizedState = effect` 这个赋值操作，将前面创建的 Hook 对象和 Effect 对象连接起来。这样，同一个 Effect 对象就同时存在于两个位置：Hook 的 `memoizedState` 和 Fiber 的 `updateQueue`，分别服务于 render 阶段的依赖比较和 commit 阶段的副作用执行。

从函数调用层级来看，整个流程的调用关系如下：

![20260106225405](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260106225405.png)

这个调用流程图清晰地展示了函数之间的调用关系：入口函数 `useEffect` 逐层调用 `mountEffect` 和 `mountEffectImpl`，然后在 `mountEffectImpl` 中并行调用 `mountWorkInProgressHook` 和 `pushEffect` 两个核心函数，最后通过赋值操作将两者的返回值关联起来。

下面我们详细分析每个步骤涉及的源码实现。

下面详细分析每个步骤的实现。首先看 mount 阶段的入口函数：

```ts
// react-reconciler/src/ReactFiberHooks.old.js

function useEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  const dispatcher = currentDispatcher();
  return dispatcher.useEffect(create, deps);
}

// mount 阶段的实现
function mountEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  return mountEffectImpl(
    PassiveEffect | PassiveStaticEffect, // Fiber flags
    Passive, // Hook flags
    create,
    deps
  );
}

function mountEffectImpl(
  fiberFlags: Flags,
  hookFlags: HookFlags,
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  // 步骤 1-2: 创建 Hook 对象并加入链表
  const hook = mountWorkInProgressHook();

  // 处理依赖项
  const nextDeps = deps === undefined ? null : deps;

  // 标记 Fiber 节点需要处理副作用
  currentlyRenderingFiber.flags |= fiberFlags;

  // 步骤 3-5: 创建 Effect 对象，加入环形链表，并存储到 Hook
  hook.memoizedState = pushEffect(
    HasEffect | hookFlags, // tag：标记需要执行
    create, // create 函数
    undefined, // destroy 函数（mount 阶段为 undefined）
    nextDeps // 依赖项
  );
}
```

`mountEffectImpl` 是 mount 阶段的核心协调函数。它先调用 `mountWorkInProgressHook` 创建 Hook 对象并加入 Hook 链表，然后调用 `pushEffect` 创建 Effect 对象并加入 Effect 环形链表，最后通过 `hook.memoizedState = pushEffect(...)` 这个赋值操作将两者关联起来。这三个步骤共同完成了 Effect Hook 在 mount 阶段的完整初始化。

#### 步骤 1-2：创建 Hook 对象并加入链表

`mountWorkInProgressHook` 负责创建新的 Hook 对象，并将其追加到 Fiber 节点的 Hook 链表尾部：

```ts
function mountWorkInProgressHook(): Hook {
  // 步骤 1: 创建全新的 Hook 对象
  const hook: Hook = {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null,
  };

  // 步骤 2: 把刚创建的 Hook 对象追加到当前 Fiber 节点的 Hook 链表尾部
  if (workInProgressHook === null) {
    // 这是链表中的第一个 Hook
    // 代表着这是第一个 hooks
    currentlyRenderingFiber.memoizedState = workInProgressHook = hook;
  } else {
    // 不是第一个，就在它后面添加，形成一个链表结构
    workInProgressHook = workInProgressHook.next = hook;
  }

  return workInProgressHook;
}
```

这个函数涉及两个关键的全局变量：

`currentlyRenderingFiber`：指向当前正在渲染的函数组件对应的 Fiber 节点。这个 Fiber 节点在上一轮 begin work 阶段就被创建了，在调用组件函数（执行 `workInProgress.type()`）之前就已经存在。

`workInProgressHook`：指向当前正在处理的 Hook 节点，初始值为 `null`。每次调用 Hook 函数时，它会指向最新创建或更新的 Hook 节点，作为链表的尾指针使用。

Hook 链表的构建逻辑很简单：如果 `workInProgressHook` 为 `null`，说明这是第一个 Hook，将 `fiber.memoizedState` 和 `workInProgressHook` 都指向新创建的 Hook；否则，通过 `workInProgressHook.next = hook` 将新 Hook 追加到链表尾部，并更新 `workInProgressHook` 指向新节点。

Hook 链表的构建过程如下图所示：

![20260106225634](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260106225634.png)

#### 步骤 3-4：创建 Effect 对象并加入环形链表

`pushEffect` 是创建和管理 Effect 环形链表的核心函数：

```ts
function pushEffect(
  tag: HookFlags,
  create: () => (() => void) | void,
  destroy: (() => void) | void,
  deps: Array<mixed> | null
): Effect {
  // 步骤 3: 创建全新的 Effect 对象
  const effect: Effect = {
    tag,
    create,
    destroy,
    deps,
    // Circular
    next: (null: any),
  };

  // 步骤 4: 把刚创建的 Effect 对象追加到当前 Fiber 节点的 Effect 环形链表尾部
  let componentUpdateQueue: null | FunctionComponentUpdateQueue =
    (currentlyRenderingFiber.updateQueue: any);

  if (componentUpdateQueue === null) {
    // 第一个 Effect，创建 updateQueue 并初始化环形链表
    componentUpdateQueue = createFunctionComponentUpdateQueue();
    currentlyRenderingFiber.updateQueue = (componentUpdateQueue: any);
    // 自己指向自己，形成单节点环形链表
    componentUpdateQueue.lastEffect = effect.next = effect;
  } else {
    const lastEffect = componentUpdateQueue.lastEffect;
    if (lastEffect === null) {
      // 链表为空，自己指向自己
      componentUpdateQueue.lastEffect = effect.next = effect;
    } else {
      // 插入到 lastEffect 之后，firstEffect 之前
      const firstEffect = lastEffect.next;
      lastEffect.next = effect;
      effect.next = firstEffect;
      componentUpdateQueue.lastEffect = effect; // 更新 lastEffect 指针
    }
  }

  // 返回 Effect 对象，用于赋值给 hook.memoizedState
  return effect;
}
```

`pushEffect` 的逻辑稍微复杂一些，因为它需要维护环形链表结构。关键点在于：

第一个 Effect 类型的 Hook 被调用时，`currentlyRenderingFiber.updateQueue` 为 `null`，此时创建 `updateQueue` 并初始化环形链表，让 Effect 的 `next` 指向自己（`effect.next = effect`），形成单节点环形链表。

后续的 Effect Hook 调用时，`updateQueue` 已存在，此时需要将新 Effect 插入到环形链表中。具体做法是：找到当前的 `lastEffect`（链表尾节点）和 `firstEffect`（链表头节点，即 `lastEffect.next`），将新 Effect 插入到它们之间（`lastEffect.next = effect; effect.next = firstEffect`），最后更新 `lastEffect` 指向新节点。

这样设计的好处是：Effect 的顺序严格按照调用顺序排列，且通过 `lastEffect` 指针可以快速访问链表头尾。遍历时从 `lastEffect.next`（第一个节点）开始，回到这个节点时结束。

Effect 环形链表的构建过程如下图所示：

![20260106225817](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260106225817.png)

#### 步骤 5：建立 Hook 与 Effect 的关联

前面两个步骤分别创建了 Hook 对象和 Effect 对象，最后一步就是将它们关联起来：

```ts
// 在 mountEffectImpl 中
hook.memoizedState = pushEffect(
  HasEffect | hookFlags,
  create,
  undefined,
  nextDeps
);
```

`pushEffect` 返回刚创建的 Effect 对象，`mountEffectImpl` 将其赋值给 `hook.memoizedState`。这个简单的赋值操作建立了 Hook 对象与 Effect 对象的直接连接。

至此，同一个 Effect 对象同时存在于两个位置：

- `hook.memoizedState`：用于 update 阶段比较依赖项
- `fiber.updateQueue` 环形链表：用于 commit 阶段批量执行

完整的数据结构关系如下：

![20260106225952](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260106225952.png)

至此，mount 阶段的核心工作完成：Hook 对象和 Effect 对象都已创建并正确链接。render 阶段通过 Hook 链表管理 Hooks 调用顺序，commit 阶段通过 Effect 环形链表高效执行副作用。

走完上面的流程后，React 会在内存中创建完整的数据结构链。以前面提到的 App 组件为例，当组件函数被调用后，内存中会形成如下的数据结构关系：

![20260115223722](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115223722.png)

这张数据结构图展示了几个关键关系：

1. App 组件与 `currentlyRenderingFiber` 是 1:1 的对应关系
2. Fiber 节点的 `memoizedState` 指向 Hook 链表（hook1 -> hook2 -> hook3）
3. Fiber 节点的 `updateQueue` 指向 update 对象，用于管理更新
4. 每个 Hook 的 `memoizedState` 指向对应的 Effect 对象
5. Effect 对象之间通过 `next` 指针形成环形链表，Fiber 的 `lastEffect` 指向最后一个 Effect

这个数据结构是理解 useEffect 执行机制的核心基础，需要仔细理解每个节点之间的关联关系。

### update 阶段：更新渲染

当组件发生更新时，`useEffect` 会进入 update 流程。这个阶段的核心任务是复用上一次的 Hook 对象，比较依赖项是否变化，然后决定是否需要重新执行副作用。所有涉及的函数源码同样在 `react-reconciler/src/ReactFiberHooks.old.js` 文件中。

update 阶段的函数调用流程如下：

![20260106230807](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260106230807.png)

这个流程图清晰地展示了 update 阶段的关键分支：根据依赖项比较结果，决定是否添加 `HasEffect` 标记。这个标记直接影响 commit 阶段是否执行副作用。

整个 update 过程的核心差异在于 Hook 对象的获取方式和依赖项的比较机制：

步骤 1-2 负责 Hook 对象的复用和更新。`updateWorkInProgressHook` 函数会在上一个渲染周期的 Hook 链表中，找到与当前位置编号对应的旧 Hook 对象，对其进行浅拷贝得到新的 Hook 对象，然后追加到 `fiber.memoizedState` 链表尾部。

步骤 3 负责获取上一次的副作用信息。与 mount 阶段不同，这里会先从旧 Hook 对象中获取上一次的 Effect 对象，提取其 `destroy` 函数和 `deps` 依赖项。

步骤 4 是关键的依赖项比较步骤。通过 `areHookInputsEqual` 函数比较新旧依赖项，如果相等，则创建不带 `HasEffect` 标记的 Effect 对象；如果不相等，则创建带 `HasEffect` 标记的 Effect 对象。这个标记决定了 commit 阶段是否会执行该副作用。

步骤 5-6 负责将新创建的 Effect 对象追加到 `fiber.updateQueue` 环形链表，并通过 `hook.memoizedState` 建立关联。

步骤 7 完成整个 update 流程，此时 Effect 链表已经更新完毕，等待 commit 阶段的执行。

下面我们详细分析每个步骤涉及的源码实现。

#### update 阶段的入口函数

```ts
// react-reconciler/src/ReactFiberHooks.old.js

function useEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  const dispatcher = currentDispatcher();
  return dispatcher.useEffect(create, deps);
}

// update 阶段的实现
function updateEffect(
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  return updateEffectImpl(PassiveEffect, HookPassive, create, deps);
}

function updateEffectImpl(
  fiberFlags: Flags,
  hookFlags: HookFlags,
  create: () => (() => void) | void,
  deps: Array<mixed> | void | null
): void {
  // 步骤 1-2: 复用旧 Hook 对象，创建新 Hook 对象
  const hook = updateWorkInProgressHook();

  // 处理依赖项
  const nextDeps = deps === undefined ? null : deps;

  // 步骤 3: 初始化 destroy 函数
  let destroy = undefined;

  // 如果存在上一次的 Hook，获取其 Effect 信息
  if (currentHook !== null) {
    const prevEffect = currentHook.memoizedState;
    destroy = prevEffect.destroy;

    // 步骤 4: 比较依赖项
    if (nextDeps !== null) {
      const prevDeps = prevEffect.deps;

      // 依赖项没有变化，创建不带 HasEffect 标记的 Effect
      if (areHookInputsEqual(nextDeps, prevDeps)) {
        // 步骤 5-6: 即使不执行，也要创建 Effect 对象以保持链表结构
        hook.memoizedState = pushEffect(hookFlags, create, destroy, nextDeps);
        return;
      }
    }
  }

  // 依赖项变化了，标记 Fiber 节点需要处理副作用
  currentlyRenderingFiber.flags |= fiberFlags;

  // 步骤 5-6: 创建带 HookHasEffect 标记的 Effect 对象
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create,
    destroy,
    nextDeps
  );
}
```

`updateEffectImpl` 是 update 阶段的核心协调函数。它的执行逻辑可以分为两条路径：

路径一：依赖项未变化。创建一个只带 `hookFlags` 的 Effect 对象（不含 `HookHasEffect` 标记）。这个 Effect 对象会被加入环形链表以保持链表结构完整，但在 commit 阶段会被跳过执行。

路径二：依赖项已变化。创建一个带 `HookHasEffect | hookFlags` 标记的 Effect 对象。`HookHasEffect` 标记会告诉 commit 阶段："这个副作用需要执行"。

#### 步骤 1-2：复用 Hook 对象

`updateWorkInProgressHook` 负责从上一次渲染的 Hook 链表中找到对应位置的 Hook，对其进行浅拷贝，然后追加到新的 Hook 链表。这个函数是 React Hooks 架构的核心部分，适用于所有类型的 Hook（`useState`、`useEffect`、`useMemo` 等）。

它的核心功能可以概括为：

1. 在上一个渲染周期的 Hook 链中找到与当前位置编号对应的旧 Hook 对象
2. 对旧 Hook 对象进行浅拷贝得到一个新的 Hook 对象
3. 把刚创建的 Hook 对象追加到当前 Fiber 节点的 Hook 链表尾部
4. 返回刚创建的 Hook 对象

这里需要强调的是，update 阶段的 Hook 对象不是全新创建的，而是基于上一次渲染的 Hook 对象进行浅拷贝得到的。这种设计让 React 能够在不同的渲染周期之间保持状态的连续性。

#### 步骤 4：依赖项比较

`areHookInputsEqual` 是依赖项比较的核心函数，它决定了 Effect 是否需要重新执行：

```ts
function areHookInputsEqual(
  nextDeps: Array<mixed>,
  prevDeps: Array<mixed> | null
): boolean {
  // 如果上一次的依赖项为 null，表示依赖项发生了变化
  if (prevDeps === null) {
    return false;
  }

  // 使用 Object.is 进行浅比较
  for (let i = 0; i < prevDeps.length && i < nextDeps.length; i++) {
    if (is(nextDeps[i], prevDeps[i])) {
      continue;
    }
    return false;
  }
  return true;
}
```

这个函数的核心逻辑非常简洁：如果上一次的依赖项为 `null`，直接返回 `false` 表示依赖项不相等；否则，使用 `Object.is`（React 中的 `is` 函数）逐个比较依赖项数组中的每一项。

这个函数的核心在于使用 `Object.is`（React 源码中的 `is` 函数）进行浅比较。这个 `is` 函数实际上就是对原生 `Object.is` 的一个封装，它的源码位于 `react@18.2.0/packages/shared/objectIs.js`，在整个 React 源码中被广泛使用。

`Object.is` 的比较规则如下：

基本类型（`number`、`string`、`boolean` 等）：值相等即相等。例如 `Object.is(1, 1)` 返回 `true`，`Object.is('hello', 'hello')` 返回 `true`。

引用类型（`object`、`array`、`function` 等）：必须是同一个引用才相等。即使两个对象的内容完全相同，但如果是不同的引用，也会被认为不相等。例如 `Object.is({a: 1}, {a: 1})` 返回 `false`。

特殊值：`Object.is(NaN, NaN)` 返回 `true`（不同于 `===`），`Object.is(+0, -0)` 返回 `false`（不同于 `===`）。

这就是为什么在依赖项中使用对象或数组时，需要特别注意引用稳定性。如果每次渲染都创建新的对象或数组，即使内容相同，`useEffect` 也会认为依赖项发生了变化，从而重新执行副作用。

![20260107092038](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260107092038.png)

从上图可以清楚地看到，当我们在依赖项中使用 `count` 这样的基本类型时，React 会通过值比较来判断是否需要重新执行 effect。如果 `count` 从 `0` 变为 `1`，`Object.is(0, 1)` 返回 `false`，effect 会重新执行；如果 `count` 保持不变，`Object.is(0, 0)` 返回 `true`，effect 不会执行。

值得一提的是，`Object.is` 这个浅比较算法不仅在 `useEffect` 的依赖项比较中使用，在 React 的其他地方也被广泛应用。为了更好地理解这一点，我们需要了解 React 类组件的更新判断流程。

#### React 类组件的更新判断流程

在 React 类组件中，当组件接收到新的 props 或 state 时，React 需要决定是否真的需要重新渲染这个组件。这个决策过程涉及 `shouldComponentUpdate` 方法和 `PureComponent` 的浅比较机制：

![20260115225743](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115225743.png)

这个流程图清晰地展示了 React 在 commit 阶段的 Before Mutation 子阶段如何决定是否执行 `getSnapshotBeforeUpdate`。关键点在于：

如果开发者没有定义 `shouldComponentUpdate` 方法，React 会检查当前组件是否继承自 `PureComponent`。

如果是 `PureComponent`，React 会自动进行浅比较：使用 `Object.is` 逐个比较新旧 state 的每个字段，以及新旧 props 的每个字段。

只有当浅比较发现 state 或 props 发生了变化，才会继续执行后续的生命周期方法（如 `getSnapshotBeforeUpdate`）。

这个判断逻辑在 React 源码的 `react-reconciler/src/ReactFiberCommitWork.old.js` 文件中有具体实现：

```ts
// react-reconciler/src/ReactFiberCommitWork.old.js

function commitBeforeMutationEffectsOnFiber(finishedWork: Fiber) {
  const current = finishedWork.alternate;
  const flags = finishedWork.flags;

  // 检查是否有 Snapshot flag（表示需要调用 getSnapshotBeforeUpdate）
  if ((flags & Snapshot) !== NoFlags) {
    setCurrentDebugFiberInDEV(finishedWork);

    switch (finishedWork.tag) {
      case ClassComponent: {
        // 只有在 current !== null 时才调用 getSnapshotBeforeUpdate
        // 这意味着组件不是首次挂载，而是更新
        if (current !== null) {
          const prevProps = current.memoizedProps;
          const prevState = current.memoizedState;
          const instance = finishedWork.stateNode;

          // 调用 getSnapshotBeforeUpdate 生命周期方法
          // 这是在 DOM 变更前最后一次读取 DOM 状态的机会
          const snapshot = instance.getSnapshotBeforeUpdate(
            finishedWork.elementType === finishedWork.type
              ? prevProps
              : resolveDefaultProps(finishedWork.type, prevProps),
            prevState
          );

          // 将 snapshot 保存到实例上，供 componentDidUpdate 使用
          instance.__reactInternalSnapshotBeforeUpdate = snapshot;
        }
        break;
      }
      case HostRoot: {
        // 清空根容器（SSR hydration 场景）
        if (supportsMutation) {
          const root = finishedWork.stateNode;
          clearContainer(root.containerInfo);
        }
        break;
      }
    }

    resetCurrentDebugFiberInDEV();
  }
}
```

从这段源码可以看出，`getSnapshotBeforeUpdate` 的调用时机非常精确：它发生在 commit 阶段的 Before Mutation 子阶段，此时 Virtual DOM 已经完成对比（reconciliation），但真实 DOM 还未发生任何变更。这个时机非常重要，因为它允许组件在 DOM 更新前捕获一些信息（如滚动位置），然后在 `componentDidUpdate` 中使用这些信息来恢复状态。

而决定是否打上 `Snapshot` flag、从而是否调用 `getSnapshotBeforeUpdate` 的逻辑，就在 render 阶段的 `beginWork` 中完成。这个过程中，`PureComponent` 的浅比较就起到了关键作用。

#### Object.is 在 React 中的广泛应用

理解了类组件的更新流程后，我们可以总结 `Object.is` 在 React 中的几个核心应用场景：

`PureComponent` 的浅比较：当类组件继承 `PureComponent` 时，React 会在 render 阶段自动使用 `Object.is` 对 props 和 state 进行浅比较。如果用户没有定义 `shouldComponentUpdate` 方法，React 会检查当前组件是否是 `PureComponent`，如果是，则用浅比较的结果来决定当前组件是否需要更新。这个浅比较会遍历 state 和 props 对象的所有可枚举属性，逐一使用 `Object.is` 进行比较。只有当所有属性都相等时，才认为组件不需要更新，从而跳过 render 和后续的 commit 阶段。

`React.memo` 的默认比较：`React.memo` 是函数组件的性能优化方案，类似于类组件的 `PureComponent`。当使用 `React.memo` 包裹函数组件时，默认的比较函数会使用 `Object.is` 对 props 进行浅比较。如果 props 没有变化，React 会跳过该组件的重新渲染，直接复用上一次的渲染结果。

Hooks 的依赖项比较：`useEffect`、`useLayoutEffect`、`useMemo`、`useCallback` 等 Hooks 在比较依赖项时，都使用相同的 `areHookInputsEqual` 函数，底层就是对依赖项数组中的每一项调用 `Object.is` 进行比较。这确保了 Hooks 在不同的渲染周期之间能够正确判断依赖项是否发生变化。

Context 的 value 比较：当 `Context.Provider` 的 `value` prop 发生变化时，React 也使用 `Object.is` 来判断是否需要通知所有消费该 Context 的组件重新渲染。

这种统一的浅比较策略带来了几个重要的好处：

行为一致性：无论是类组件、函数组件还是 Hooks，React 都使用相同的比较算法，开发者只需要理解一套规则。

性能可预测：浅比较的性能开销是固定的（O(n)，n 为属性数量），不会因为对象嵌套层级而指数增长。

鼓励不可变数据：由于使用引用比较，React 鼓励开发者使用不可变数据更新模式（如 `...` 展开运算符、`Object.assign`、`Array.concat` 等），这也符合函数式编程的最佳实践。

```ts
// 错误示例：每次渲染都创建新对象，导致 effect 总是执行
useEffect(() => {
  console.log("effect 执行");
}, [{ id: 1 }]); // 每次渲染 { id: 1 } 都是新对象

// 正确示例：使用稳定的引用
const config = useMemo(() => ({ id: 1 }), []);
useEffect(() => {
  console.log("effect 执行");
}, [config]); // config 引用稳定，只在必要时才执行
```

这种浅比较的设计是性能和准确性之间的权衡。深比较虽然能检测对象内容的变化，但性能开销较大；浅比较虽然要求开发者注意引用稳定性，但性能更好，也更加可预测。

#### mount 与 update 的关键差异

通过对比 mount 和 update 两个阶段，我们可以总结出三个关键差异：

Hook 对象的来源不同。mount 阶段通过 `mountWorkInProgressHook` 全新创建 Hook 对象，所有字段初始化为 `null`；update 阶段通过 `updateWorkInProgressHook` 对上一个渲染周期的 Hook 对象进行浅拷贝，保留了上一次的状态信息。

Effect 对象的 `tag` 标记不同。mount 阶段创建的 Effect 对象带有 `HookHasEffect | HookPassive` 标记，确保首次渲染时副作用必定执行；update 阶段根据依赖项比较结果决定标记，依赖项相等时只带 `HookPassive` 标记（不执行），依赖项不相等时带 `HookHasEffect | HookPassive` 标记（执行）。

`destroy` 函数的来源不同。mount 阶段 `destroy` 函数为 `undefined`，因为还没有执行过 `create` 函数；update 阶段从 `currentHook.memoizedState` 中提取上一次的 `destroy` 函数，用于在执行新的 `create` 函数之前清理旧的副作用。

这三个差异共同实现了 React 的副作用管理策略：

- 在组件的 mount 阶段，`useEffect` 的 `create` 函数必定会被执行
- 在组件的 update 阶段，`useEffect` 的 `create` 函数只有在依赖项发生变化时才会被执行

可以用一个对比表格来更清晰地展示这些差异：

| 阶段                   | Hook 对象 | Effect tag                     | destroy 函数 | 是否执行 create |
| ---------------------- | --------- | ------------------------------ | ------------ | --------------- |
| mount                  | 全新创建  | `HookHasEffect \| HookPassive` | `undefined`  | 必定执行        |
| update（依赖项相等）   | 浅拷贝    | `HookPassive`                  | 从上次提取   | 不执行          |
| update（依赖项不相等） | 浅拷贝    | `HookHasEffect \| HookPassive` | 从上次提取   | 执行            |

至此，update 阶段的核心工作完成：Hook 对象已复用并更新，Effect 对象已创建并正确标记，等待 commit 阶段根据 `HookHasEffect` 标记决定是否执行副作用。

## commit 阶段：执行 effect

render 阶段只是创建了 effect 链表，真正的执行发生在 commit 阶段。commit 阶段分为三个子阶段：

![20260109112859](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109112859.png)

### Before Mutation 阶段

Before Mutation 阶段发生在 DOM 变更之前，是 commit 阶段的第一个子阶段。这个阶段负责 `useEffect` 的调度和执行、处理 focus/blur 逻辑、调用 `getSnapshotBeforeUpdate` 生命周期。

#### useEffect 的调度时机

`useEffect` 的调度实际上发生在三个子阶段（Before Mutation、Mutation、Layout）执行之前，在 `commitRootImpl` 函数中：

```ts
function commitRootImpl(...) {
  // 1. 提前调度 useEffect
  if (
    (finishedWork.subtreeFlags & PassiveMask) !== NoFlags ||
    (finishedWork.flags & PassiveMask) !== NoFlags
  ) {
    if (!rootDoesHavePassiveEffects) {
      rootDoesHavePassiveEffects = true;
      scheduleCallback(NormalSchedulerPriority, () => {
        flushPassiveEffects();
        return null;
      });
    }
  }

  // 2. 执行三个子阶段
  if (subtreeHasEffects || rootHasEffect) {
    commitBeforeMutationEffects(root, finishedWork);
    commitMutationEffects(root, finishedWork, lanes);
    commitLayoutEffects(finishedWork, root, lanes);
  }

  // 3. 保存 effectList
  if (rootDoesHavePassiveEffects) {
    rootDoesHavePassiveEffects = false;
    rootWithPendingPassiveEffects = root;
  }
}
```

`scheduleCallback` 在三个子阶段之前就被调用，确保 `useEffect` 的调度在 commit 阶段其他调度之前排队。通过 `rootDoesHavePassiveEffects` 标记确保只调度一次。`rootWithPendingPassiveEffects` 要等到 Layout 阶段之后才赋值，因为在三个子阶段执行过程中 effect 列表可能还会变化。

#### flushPassiveEffects 的执行流程

当 Scheduler 在浏览器空闲时触发 `flushPassiveEffects` 后，整个流程分为四个阶段：入口准备、清理副作用、挂载副作用、收尾处理。下面分别展示每个阶段的详细流程。

##### 1. 入口和准备阶段

这个阶段负责检查是否有待处理的副作用，计算执行优先级，并进入核心实现函数。

![20260109125416](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109125416.png)

入口函数 `flushPassiveEffects` 首先检查是否有待处理的副作用。如果没有直接返回，如果有则保存根节点信息并计算优先级。然后进入核心函数 `flushPassiveEffectsImpl`，在这里清空全局变量，设置执行上下文，准备进入两个主要阶段。

##### 2. 清理阶段（commitPassiveUnmountEffects）

这个阶段使用深度优先遍历 Fiber 树，执行所有需要清理的副作用的 destroy 函数。

![20260109125722](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109125722.png)

清理阶段采用 begin-complete 模式遍历 Fiber 树。在 begin 阶段向下遍历，寻找有 Passive 标记的节点。在 complete 阶段向上回溯，对每个有 Passive 标记的 FunctionComponent 节点，遍历其 Effect 链表，调用每个 effect 的 destroy 函数。

##### 3. 挂载阶段（commitPassiveMountEffects）

这个阶段同样使用深度优先遍历 Fiber 树，执行所有新的副作用的 create 函数，并保存返回的清理函数。

![20260109125820](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109125820.png)

挂载阶段的遍历逻辑与清理阶段类似。对于 FunctionComponent 节点，遍历其 Effect 链表，调用每个 effect 的 create 函数，并将返回值保存为新的 destroy 函数。这个 destroy 函数会在下次更新或组件卸载时被调用。

##### 4. 收尾阶段

两个主要阶段完成后，进行收尾工作。

![20260109125912](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109125912.png)

收尾阶段恢复执行上下文，刷新在副作用执行期间产生的同步回调，处理过渡效果的回调，恢复之前保存的优先级，释放缓存资源，最后返回 true 表示整个流程执行成功。

整个流程完成后意味着：

1. 所有标记为 Passive 的副作用都已执行完毕。旧的副作用清理函数已调用，新的副作用函数已执行，新的清理函数已保存到 `effect.destroy` 等待下次调用。

2. React 应用恢复到正常状态。执行上下文已恢复，优先级已重置，不会影响后续的更新和渲染。如果副作用中触发了新的状态更新，这些更新会按照正常的优先级调度流程处理。

3. Scheduler 的任务完成。浏览器空闲时调度的这个异步任务已执行完毕，控制权交还给浏览器。如果还有其他待处理的副作用（比如用户在副作用执行期间又触发了新的更新），会在下次浏览器空闲时再次调度执行。

4. 用户可以看到完整的更新效果。DOM 已经更新完成（在 commit 的 Mutation 阶段），现在副作用也执行完毕。比如数据获取、订阅监听、日志上报等副作用操作都已完成，整个更新流程彻底结束。

#### 第一步：flushPassiveEffects 入口

```ts
export function flushPassiveEffects(): boolean {
  if (rootWithPendingPassiveEffects !== null) {
    const root = rootWithPendingPassiveEffects;
    const remainingLanes = pendingPassiveEffectsRemainingLanes;
    pendingPassiveEffectsRemainingLanes = NoLanes;

    // 计算执行优先级
    const renderPriority = lanesToEventPriority(pendingPassiveEffectsLanes);
    const priority = lowerEventPriority(DefaultEventPriority, renderPriority);

    // 保存当前状态
    const prevTransition = ReactCurrentBatchConfig.transition;
    const previousPriority = getCurrentUpdatePriority();

    try {
      ReactCurrentBatchConfig.transition = null;
      setCurrentUpdatePriority(priority);
      return flushPassiveEffectsImpl();
    } finally {
      // 恢复状态并释放缓存
      setCurrentUpdatePriority(previousPriority);
      ReactCurrentBatchConfig.transition = prevTransition;
      releaseRootPooledCache(root, remainingLanes);
    }
  }
  return false;
}
```

这个函数负责计算优先级，保存并恢复执行上下文，确保 effect 执行不会影响其他更新。

#### 第二步：flushPassiveEffectsImpl 核心实现

```ts
function flushPassiveEffectsImpl() {
  if (rootWithPendingPassiveEffects === null) {
    return false;
  }

  // 获取并清空全局变量
  const transitions = pendingPassiveTransitions;
  pendingPassiveTransitions = null;
  const root = rootWithPendingPassiveEffects;
  const lanes = pendingPassiveEffectsLanes;
  rootWithPendingPassiveEffects = null;
  pendingPassiveEffectsLanes = NoLanes;

  // 设置执行上下文
  const prevExecutionContext = executionContext;
  executionContext |= CommitContext;

  // 核心：先清理再挂载
  commitPassiveUnmountEffects(root.current);
  commitPassiveMountEffects(root, root.current, lanes, transitions);

  // 恢复上下文并刷新回调
  executionContext = prevExecutionContext;
  flushSyncCallbacks();

  return true;
}
```

这个函数协调两个阶段的执行。先清理旧的 effect，再挂载新的 effect，避免清理时访问到被修改的资源。设置 `executionContext |= CommitContext` 防止 effect 中触发新渲染导致死循环。

#### 第三步：深度优先遍历策略

React 使用深度优先遍历 Fiber 树，通过 begin 和 complete 两个函数配合完成。遍历顺序如下图：

![20260109130042](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109130042.png)

向下遍历（begin 函数）：

```ts
function commitPassiveUnmountEffects_begin() {
  while (nextEffect !== null) {
    const fiber = nextEffect;
    const child = fiber.child;

    // 处理删除的子节点
    if ((nextEffect.flags & ChildDeletion) !== NoFlags) {
      // ... 处理删除逻辑
    }

    // 有子节点继续向下，否则开始回溯
    if ((fiber.subtreeFlags & PassiveMask) !== NoFlags && child !== null) {
      nextEffect = child;
    } else {
      commitPassiveUnmountEffects_complete();
    }
  }
}
```

回溯遍历（complete 函数）：

```ts
function commitPassiveUnmountEffects_complete() {
  while (nextEffect !== null) {
    const fiber = nextEffect;

    // 处理当前节点的 effects
    if ((fiber.flags & Passive) !== NoFlags) {
      commitPassiveUnmountOnFiber(fiber);
    }

    const sibling = fiber.sibling;

    // 有兄弟节点就处理兄弟，否则继续向上
    if (sibling !== null) {
      nextEffect = sibling;
      return;
    }

    nextEffect = fiber.return;
  }
}
```

#### 第四步：执行 Effect 回调

当遍历到有 Passive 标记的函数组件时，React 会获取该组件的 Effect 链表并执行相应的回调。这个 Effect 链表是在 render 阶段通过 `mountEffect` 或 `updateEffect` 创建的循环链表，保存在 `fiber.updateQueue.lastEffect` 中。

每个 Effect 对象包含以下关键属性：

- `tag`：标记 effect 的类型，通过位运算判断是否需要执行
- `create`：用户传入的副作用函数
- `destroy`：上次 create 执行返回的清理函数
- `next`：指向下一个 effect，形成循环链表

Unmount 阶段（执行清理函数）

在清理阶段，React 遍历每个组件的 Effect 链表，找到需要清理的 effect 并执行其 destroy 函数：

```ts
function commitHookEffectListUnmount(
  flags,
  finishedWork,
  nearestMountedAncestor
) {
  const updateQueue = finishedWork.updateQueue;
  const lastEffect = updateQueue?.lastEffect;

  if (lastEffect !== null) {
    // 从第一个 effect 开始遍历循环链表
    let effect = lastEffect.next;
    do {
      // 通过位运算检查 effect.tag 是否匹配 flags
      // 只有匹配的 effect 才会执行清理
      if ((effect.tag & flags) === flags) {
        const destroy = effect.destroy;
        // 立即清空 destroy，防止重复调用
        effect.destroy = undefined;

        if (destroy !== undefined) {
          // 通过 try-catch 包裹，确保一个 effect 出错不影响其他
          safelyCallDestroy(finishedWork, nearestMountedAncestor, destroy);
        }
      }
      effect = effect.next;
    } while (effect !== lastEffect.next);
  }
}

function safelyCallDestroy(current, nearestMountedAncestor, destroy) {
  try {
    // 执行用户定义的清理函数
    destroy();
  } catch (error) {
    // 捕获错误并上报，但不会中断其他 effect 的执行
    captureCommitPhaseError(current, nearestMountedAncestor, error);
  }
}
```

典型的清理场景包括：取消网络请求、移除事件监听、清除定时器、断开 WebSocket 连接等。

Mount 阶段（执行创建函数）

在挂载阶段，React 遍历 Effect 链表，执行 effect 的 create 函数，并将返回值保存为新的 destroy：

```ts
function commitHookEffectListMount(flags, finishedWork) {
  const updateQueue = finishedWork.updateQueue;
  const lastEffect = updateQueue?.lastEffect;

  if (lastEffect !== null) {
    let effect = lastEffect.next;
    do {
      // 同样通过位运算检查是否需要执行
      if ((effect.tag & flags) === flags) {
        const create = effect.create;
        // 执行副作用函数并保存返回的清理函数
        // 这个清理函数会在下次更新或组件卸载时调用
        effect.destroy = create();
      }
      effect = effect.next;
    } while (effect !== lastEffect.next);
  }
}
```

典型的副作用操作包括：发起数据请求、订阅外部数据源、手动修改 DOM、启动动画、上报日志等。

设计要点说明：

1. 分阶段执行的必要性：必须先执行所有组件的清理函数，再执行所有组件的创建函数。这样可以避免在清理过程中访问到已被新 effect 修改的资源，保证清理的可靠性。

2. 错误隔离机制：通过 `safelyCallDestroy` 和 try-catch 确保某个 effect 出错不会影响其他 effect 的执行。React 会捕获错误并通过错误边界机制处理，但不会中断整个 commit 流程。

3. 循环链表遍历：使用 `do...while` 循环遍历，从 `lastEffect.next` 开始直到再次回到起点，确保所有 effect 都被访问到。这种数据结构让添加和遍历 effect 都非常高效。

4. 标记位匹配：通过 `(effect.tag & flags) === flags` 位运算精确控制哪些 effect 需要执行。比如 `HookPassive | HookHasEffect` 表示只执行被动副作用且有变化的 effect，跳过依赖未变化的 effect。

#### Before Mutation 阶段的其他职责

除了调度 `useEffect`，Before Mutation 阶段还负责两项任务：

1. 处理焦点状态：当 Suspense 组件切换到 fallback 时，检测焦点元素是否在边界内，设置标记供后续触发 blur 事件

2. 调用 `getSnapshotBeforeUpdate`：这是类组件的生命周期钩子，在 DOM 变更前捕获信息（如滚动位置）

```ts
function commitBeforeMutationEffectsOnFiber(finishedWork: Fiber) {
  const flags = finishedWork.flags;

  // 处理 Suspense 焦点逻辑
  if (finishedWork.tag === SuspenseComponent && /* ... */) {
    shouldFireAfterActiveInstanceBlur = true;
    beforeActiveInstanceBlur(finishedWork);
  }

  // 调用 getSnapshotBeforeUpdate
  if ((flags & Snapshot) !== NoFlags && finishedWork.tag === ClassComponent) {
    const instance = finishedWork.stateNode;
    const snapshot = instance.getSnapshotBeforeUpdate(prevProps, prevState);
    instance.__reactInternalSnapshotBeforeUpdate = snapshot;
  }
}
```

这些操作必须在 DOM 变更之前执行，才能正确读取旧的 DOM 状态。收集的快照和焦点状态会在后续的 Mutation 和 Layout 阶段使用。

### Mutation 阶段：真正的 DOM 变更

在 commit 阶段，React 按照固定的顺序执行三个子阶段：

1. Before Mutation 阶段：在 DOM 变更前执行，调度 `useEffect`、处理焦点、调用 `getSnapshotBeforeUpdate`。只读取 DOM 状态，不做修改。

2. Mutation 阶段（当前阶段）：执行真正的 DOM 操作，根据 Fiber 节点上的 flags 标记进行插入、更新和删除。用户能看到的界面变化就是在这里产生的。

3. Layout 阶段：DOM 更新完成后立即同步执行，处理 `useLayoutEffect`、类组件生命周期、更新 ref。此时新 DOM 树已生成，但浏览器还未绘制。

Mutation 阶段承上启下，它接收 render 阶段计算出的更新信息，将虚拟 DOM 的变化应用到真实 DOM 上，为 Layout 阶段读取最新 DOM 信息做好准备。

#### 一、执行流程概览

Mutation 阶段从 `commitMutationEffects` 入口开始，采用深度优先遍历策略处理整棵 Fiber 树：

```ts
export function commitMutationEffects(root, finishedWork, committedLanes) {
  // 保存全局状态用于错误处理和调试
  inProgressLanes = committedLanes;
  inProgressRoot = root;

  // 开始遍历 Fiber 树执行 DOM 操作
  commitMutationEffectsOnFiber(finishedWork, root, committedLanes);

  // 清空全局状态
  inProgressLanes = null;
  inProgressRoot = null;
}
```

核心函数 `commitMutationEffectsOnFiber` 对每个 Fiber 节点执行三个固定步骤：

1. 递归处理子节点（先处理删除，再处理更新）
2. 处理当前节点的位置（Placement 标记）
3. 执行特定的更新操作（根据节点类型）

这种深度优先策略确保子节点的 DOM 操作先于父节点执行，保证了组件卸载和清理的正确顺序。下面是完整的执行流程：

![20260109215529](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109215529.png)

流程图展示了 Mutation 阶段的完整执行路径。整个过程分为三个关键步骤：

步骤一：递归处理子节点

深度优先遍历的核心步骤。首先检查 deletions 数组，如果有被删除的子节点，就先调用 `commitDeletionEffects` 进行清理（卸载组件、移除 DOM、清理 ref）。然后通过 `subtreeFlags & MutationMask` 快速判断子树是否有变更，有的话就递归遍历 child 链表。这确保了子节点的 DOM 操作先于父节点执行。

```ts
function recursivelyTraverseMutationEffects(root, parentFiber, lanes) {
  // 先处理删除的子节点
  const deletions = parentFiber.deletions;
  if (deletions !== null) {
    for (let i = 0; i < deletions.length; i++) {
      commitDeletionEffects(root, parentFiber, deletions[i]);
    }
  }

  // 再递归处理有副作用的子节点
  if (parentFiber.subtreeFlags & MutationMask) {
    let child = parentFiber.child;
    while (child !== null) {
      commitMutationEffectsOnFiber(child, root, lanes);
      child = child.sibling;
    }
  }
}
```

步骤二：处理节点位置

子节点处理完成后，检查当前节点的 Placement 标记。如果有就调用 `commitPlacement` 将新创建或移动的 DOM 节点插入到正确位置，然后立即清除标记防止重复执行。

步骤三：执行更新操作

根据 fiber.tag 类型执行相应的更新。HostComponent 调用 `commitUpdate` 更新属性和样式，HostText 调用 `commitTextUpdate` 更新文本内容，FunctionComponent 处理 `useLayoutEffect` 的清理。

#### 二、DOM 删除：组件卸载的完整流程

删除 DOM 节点是 Mutation 阶段最复杂的操作之一，涉及组件卸载、清理函数调用、ref 分离等多个步骤。`commitDeletionEffects` 函数负责协调整个删除流程：

![20260109220430](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109220430.png)

删除流程的核心在于深度优先遍历，确保子组件先于父组件被清理。对于函数组件，先执行所有 Hook 的 destroy 函数；对于类组件，先调用 componentWillUnmount 和分离 ref；对于 DOM 节点，则先递归处理子节点再移除自身。最后通过 detachFiberMutation 断开 Fiber 连接，释放内存。

```ts
function commitDeletionEffectsOnFiber(
  finishedRoot: FiberRoot,
  nearestMountedAncestor: Fiber,
  deletedFiber: Fiber
) {
  onCommitUnmount(deletedFiber);

  switch (deletedFiber.tag) {
    case FunctionComponent:
    case ForwardRef:
    case MemoComponent:
    case SimpleMemoComponent: {
      // 1. 调用所有 effect 的 destroy 函数
      if (!offscreenSubtreeWasHidden) {
        const updateQueue = deletedFiber.updateQueue;
        if (updateQueue !== null) {
          const lastEffect = updateQueue.lastEffect;
          if (lastEffect !== null) {
            const firstEffect = lastEffect.next;
            let effect = firstEffect;
            do {
              const { destroy, tag } = effect;
              if (destroy !== undefined) {
                if ((tag & HookInsertion) !== NoHookEffect) {
                  safelyCallDestroy(
                    deletedFiber,
                    nearestMountedAncestor,
                    destroy
                  );
                } else if ((tag & HookLayout) !== NoHookEffect) {
                  safelyCallDestroy(
                    deletedFiber,
                    nearestMountedAncestor,
                    destroy
                  );
                }
              }
              effect = effect.next;
            } while (effect !== firstEffect);
          }
        }
      }

      // 2. 递归处理子节点
      recursivelyTraverseDeletionEffects(
        finishedRoot,
        nearestMountedAncestor,
        deletedFiber
      );
      return;
    }
    case ClassComponent: {
      // 1. 分离 ref
      if (!offscreenSubtreeWasHidden) {
        safelyDetachRef(deletedFiber, nearestMountedAncestor);

        // 2. 调用 componentWillUnmount
        const instance = deletedFiber.stateNode;
        if (typeof instance.componentWillUnmount === "function") {
          safelyCallComponentWillUnmount(
            deletedFiber,
            nearestMountedAncestor,
            instance
          );
        }
      }
      recursivelyTraverseDeletionEffects(
        finishedRoot,
        nearestMountedAncestor,
        deletedFiber
      );
      return;
    }
    case HostComponent:
    case HostText: {
      if (supportsMutation) {
        // 保存当前的 hostParent
        const prevHostParent = hostParent;
        const prevHostParentIsContainer = hostParentIsContainer;
        hostParent = null;

        // 先递归处理子节点
        recursivelyTraverseDeletionEffects(
          finishedRoot,
          nearestMountedAncestor,
          deletedFiber
        );

        // 恢复 hostParent，然后删除 DOM 节点
        hostParent = prevHostParent;
        hostParentIsContainer = prevHostParentIsContainer;

        if (hostParent !== null) {
          if (hostParentIsContainer) {
            removeChildFromContainer(hostParent, deletedFiber.stateNode);
          } else {
            removeChild(hostParent, deletedFiber.stateNode);
          }
        }
      }
      return;
    }
  }
}
```

删除操作的执行顺序至关重要：函数组件和类组件先调用清理函数（destroy、componentWillUnmount）再递归处理子节点，而 DOM 节点则先递归删除子节点的副作用最后才从 DOM 树中移除自身。这种顺序确保了子组件的清理逻辑先于父组件执行，符合组件生命周期的语义。

#### 三、DOM 插入：精确定位插入位置

将新创建或移动的 DOM 节点插入到正确位置是另一个关键操作。`commitPlacement` 函数需要找到准确的插入位置（锚点）：

```ts
function commitPlacement(finishedWork: Fiber): void {
  if (!supportsMutation) {
    return;
  }

  // 1. 找到父 DOM 节点
  const parentFiber = getHostParentFiber(finishedWork);

  switch (parentFiber.tag) {
    case HostComponent: {
      const parent = parentFiber.stateNode;

      // 2. 找到插入位置（锚点）
      const before = getHostSibling(finishedWork);

      // 3. 执行插入
      insertOrAppendPlacementNode(finishedWork, before, parent);
      break;
    }
    case HostRoot:
    case HostPortal: {
      const parent = parentFiber.stateNode.containerInfo;
      const before = getHostSibling(finishedWork);
      insertOrAppendPlacementNodeIntoContainer(finishedWork, before, parent);
      break;
    }
  }
}
```

插入位置的查找通过 `getHostSibling` 函数完成，这是 React 最复杂的函数之一。它需要找到第一个不带 Placement 标记的兄弟节点作为锚点：

1. 向上查找：找到有兄弟节点的祖先
2. 向后遍历：移动到兄弟节点
3. 向下查找：如果兄弟不是 Host 类型，就向下找到它的第一个 Host 子节点
4. 跳过 Placement：如果兄弟节点也在插入中，跳过继续找下一个

这个过程确保新节点插入到正确的相对位置，保持 Fiber 树和 DOM 树的结构一致。

#### 四、DOM 更新：属性和文本的同步

DOM 更新操作相对简单，主要分为两类：元素属性更新和文本内容更新。

元素属性更新：

```ts
case HostComponent: {
  // ... 先递归处理子节点和位置

  if (flags & Update) {
    const instance = finishedWork.stateNode;
    const updatePayload = finishedWork.updateQueue; // ['key1', value1, 'key2', value2, ...]
    finishedWork.updateQueue = null;

    if (updatePayload !== null) {
      commitUpdate(instance, updatePayload, type, oldProps, newProps, finishedWork);
    }
  }
}
```

`updatePayload` 是在 render 阶段的 `completeWork` 中通过 `diffProperties` 计算出来的，格式为 `['key1', value1, 'key2', value2, ...]`。`commitUpdate` 函数遍历这个数组，将所有变化的属性同步到真实 DOM。

文本内容更新：

```ts
case HostText: {
  // ... 先递归处理子节点和位置

  if (flags & Update) {
    const textInstance = finishedWork.stateNode;
    const newText = finishedWork.memoizedProps;
    const oldText = current?.memoizedProps;

    commitTextUpdate(textInstance, oldText, newText); // 直接修改 nodeValue
  }
}
```

#### 五、特殊 Hooks 处理：useInsertionEffect 和 useLayoutEffect

Mutation 阶段还需要处理两个特殊的 Hook，它们的执行时机和 `useEffect` 不同：

```ts
case FunctionComponent: {
  // ... 先递归处理子节点和位置

  if (flags & Update) {
    // useInsertionEffect：Mutation 阶段同步执行清理和挂载
    commitHookEffectListUnmount(HookInsertion | HookHasEffect, finishedWork);
    commitHookEffectListMount(HookInsertion | HookHasEffect, finishedWork);

    // useLayoutEffect：只在 Mutation 阶段执行清理，挂载延迟到 Layout 阶段
    commitHookEffectListUnmount(HookLayout | HookHasEffect, finishedWork);
  }
}
```

三个 Hook 的执行时机对比：

- `useInsertionEffect`：Mutation 阶段完整执行（清理 + 挂载），用于在 DOM 变更同时插入样式，避免样式闪烁
- `useLayoutEffect`：Mutation 阶段只执行清理，挂载延迟到 Layout 阶段，确保读取 DOM 时所有变更都已完成
- `useEffect`：在 Before Mutation 阶段被调度，实际执行是异步的，在所有 DOM 更新和浏览器绘制完成后，利用浏览器空闲时间执行

#### 六、核心设计原则

Mutation 阶段的设计体现了 React 对性能和可靠性的考量：

1. 同步执行保证一致性

所有操作同步执行，不可中断，确保 DOM 始终处于一致状态，用户不会看到中间状态。

2. 深度优先确保顺序

子节点的 DOM 操作先于父节点执行，保证组件生命周期钩子（如 `componentWillUnmount`）和 effect 清理函数按正确顺序调用。

3. 先删后插优化性能

删除操作在递归遍历中最先执行，插入操作随后进行。这避免了 DOM 操作冲突，还能复用被删除节点的位置。

4. 错误边界隔离影响

每个 DOM 操作都包裹在 try-catch 中，错误会被捕获并传递给最近的错误边界组件，不会影响其他节点。

5. ref 延迟绑定保证有效性

删除或更新节点时先分离旧 ref，等到 Layout 阶段再附加新 ref，确保 ref 始终指向有效的 DOM 节点。

### Layout 阶段：DOM 更新后的同步操作

Layout 阶段是 commit 阶段的最后一个子阶段，发生在 DOM 变更完成之后、浏览器绘制之前。这个阶段被称为 "layout" 是因为此时所有 DOM 变更都已完成，JavaScript 可以获取到新的 DOM 节点和最新的布局信息（如元素尺寸、位置），但浏览器还未完成实际渲染。

Layout 阶段触发的生命周期钩子和 Hook 可以直接访问已经改变的 DOM，因此可以安全地读取布局信息。这也是 `useLayoutEffect` 和 `useEffect` 的关键区别：`useLayoutEffect` 在此阶段同步执行，而 `useEffect` 异步调度到浏览器绘制后执行。

#### 一、Fiber 树的切换时机

在 Layout 阶段开始前，React 会执行一个关键操作：切换 current Fiber 树。这个切换发生在 Mutation 阶段结束后、Layout 阶段开始前：

```ts
// 在 Mutation 结束后、Layout 开始前
root.current = finishedWork;

// 然后开始 Layout 阶段
commitLayoutEffects(root, lanes);
```

这个时机选择非常精妙。workInProgress Fiber 树在此刻成为新的 current Fiber 树，这个切换时机确保了不同生命周期钩子访问到正确的 DOM 状态：

- `componentWillUnmount` 在 Mutation 阶段执行，此时 current 还指向旧的 Fiber 树，因此访问的是更新前的旧 DOM，保证组件卸载时能正确访问原本的 DOM 状态

- `componentDidMount` 和 `componentDidUpdate` 在 Layout 阶段执行，此时 current 已指向新的 Fiber 树，因此访问的是更新后的新 DOM，使得组件可以基于最新 DOM 进行操作（如获取元素尺寸、触发动画）

这种设计让不同生命周期钩子能访问到符合其语义的 DOM 状态，避免混淆和错误。

#### 二、执行流程：深度优先遍历

Layout 阶段从 `commitLayoutEffects` 入口开始，同样采用深度优先遍历策略：

```ts
export function commitLayoutEffects(finishedWork, root, committedLanes) {
  inProgressLanes = committedLanes;
  inProgressRoot = root;

  // 开始深度优先遍历
  commitLayoutEffects_begin(finishedWork, root, committedLanes);

  inProgressLanes = null;
  inProgressRoot = null;
}
```

遍历过程通过 begin 和 complete 两个函数配合，向下遍历子节点，向上回溯兄弟节点：

![20260115230119](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115230119.png)

遍历流程采用深度优先策略，通过 `subtreeFlags & LayoutMask` 快速判断子树是否需要处理，避免不必要的遍历。对于 OffscreenComponent，如果隐藏则直接跳过，如果从隐藏变为显示则需要重新激活其 layout effects。整个过程向下遍历子节点，向上回溯兄弟节点和父节点，确保每个节点都被访问。

#### 三、核心逻辑：不同组件类型的处理

`commitLayoutEffectOnFiber` 函数根据组件类型执行相应的 layout 操作：

![20260115231147](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115231147.png)

Layout 阶段根据组件类型执行不同操作。函数组件执行 useLayoutEffect 回调，类组件调用 componentDidMount 或 componentDidUpdate 以及 setState 回调，DOM 元素触发 autoFocus 等特殊行为，根节点执行 ReactDOM.render 的回调。所有操作完成后，统一检查并附加 ref，确保 ref 指向最新的 DOM 节点。

函数组件：执行 useLayoutEffect

```ts
case FunctionComponent: {
  if (!offscreenSubtreeWasHidden) {
    commitHookEffectListMount(HookLayout | HookHasEffect, finishedWork);
  }
}
```

`commitHookEffectListMount` 遍历 Effect 链表，执行所有带 `HookLayout | HookHasEffect` 标记的 effect 的 create 函数，并将返回值保存为新的 destroy。注意 `useLayoutEffect` 的清理函数已在 Mutation 阶段调用，整个过程（清理 → 回调）是同步的，没有浏览器渲染介入。

类组件：调用生命周期和回调

```ts
case ClassComponent: {
  const instance = finishedWork.stateNode;
  if (finishedWork.flags & Update && !offscreenSubtreeWasHidden) {
    if (current === null) {
      instance.componentDidMount();
    } else {
      instance.componentDidUpdate(prevProps, prevState, snapshot);
    }
  }

  // 执行 setState 的回调函数
  const updateQueue = finishedWork.updateQueue;
  if (updateQueue !== null) {
    commitUpdateQueue(finishedWork, updateQueue, instance);
  }
}
```

`componentDidUpdate` 的第三个参数是 Before Mutation 阶段保存的快照值（`getSnapshotBeforeUpdate` 返回值），使组件可以对比更新前后的 DOM 状态。`setState` 的第二个参数回调也在此执行，可以安全访问更新后的 DOM 和 state。

根节点：执行 ReactDOM.render 回调

```ts
case HostRoot: {
  const updateQueue = finishedWork.updateQueue;
  if (updateQueue !== null) {
    commitUpdateQueue(finishedWork, updateQueue, instance);
  }
}
```

如果 `ReactDOM.render` 的第三个参数传入了回调函数，会在此执行。

DOM 元素：触发特殊行为

```ts
case HostComponent: {
  if (current === null && finishedWork.flags & Update) {
    commitMount(instance, type, props, finishedWork);
  }
}
```

`commitMount` 主要负责触发特殊 DOM 行为，如检查元素的 `autoFocus` 属性并自动聚焦。

#### 四、ref 的附加时机

在 Mutation 阶段，旧的 ref 已被分离，现在需要将新 ref 附加到更新后的 DOM 节点：

```ts
function commitAttachRef(finishedWork: Fiber) {
  const ref = finishedWork.ref;
  if (ref !== null) {
    const instance = finishedWork.stateNode;

    // 根据 ref 类型执行不同操作
    if (typeof ref === "function") {
      ref(instance); // 回调 ref
    } else {
      ref.current = instance; // 对象 ref
    }
  }
}
```

ref 附加在 `commitLayoutEffectOnFiber` 执行完成后进行，确保两点：一是 ref 指向正确的最新 DOM 节点，二是开发者在生命周期钩子（componentDidMount）或 useLayoutEffect 中访问 ref 时能拿到有效引用。

#### 五、useLayoutEffect 与 useEffect 的执行时机

通过前面的分析，可以清晰看到两者的执行时机差异：

![20260109221603](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109221603.png)

`useLayoutEffect` 的清理函数在 Mutation 阶段同步执行，回调函数在 Layout 阶段同步执行，整个过程是同步的会阻塞浏览器渲染。因此可以在回调中读取 DOM 布局信息并同步触发重渲染，用户不会看到闪烁。

`useEffect` 在 Before Mutation 阶段被调度，清理函数和回调函数都在浏览器渲染完成后异步执行，不会阻塞浏览器渲染。但如果在回调中触发重渲染，用户可能看到两次渲染结果（闪烁）。

因此，如果 effect 需要读取 DOM 布局信息或同步触发重渲染，使用 useLayoutEffect；否则优先使用 useEffect 以获得更好的性能。

#### 六、核心设计原则

Layout 阶段的设计体现了几个关键原则：

1. 同步执行保证一致性

所有操作同步执行，确保生命周期钩子和 ref 能访问一致的完整 DOM 状态，避免时序问题。

2. DOM 更新后、浏览器渲染前

此时 DOM 已是最新，但浏览器未绘制。开发者可以读取最新布局信息，基于这些信息触发新更新也能在用户看到首次渲染前完成，避免闪烁。

3. Fiber 树切换的精妙时机

在 Mutation 结束后、Layout 开始前切换 current Fiber 树，确保 componentWillUnmount 访问旧 DOM，componentDidMount/componentDidUpdate 访问新 DOM，语义清晰一致。

4. ref 延迟附加保证有效性

ref 在 Layout 阶段附加，始终指向有效的最新 DOM 节点。附加时机在生命周期钩子执行后或同时，开发者可以安全访问 ref。

5. 支持同步重渲染

在 useLayoutEffect 或 componentDidMount/componentDidUpdate 中触发状态更新，React 会同步处理，用户只看到最终渲染结果，这是 useLayoutEffect 能避免闪烁的关键。

通过这些机制，Layout 阶段成为连接 React 虚拟 DOM 更新和浏览器实际渲染的桥梁，为开发者提供强大而灵活的 DOM 操作能力。

## destroy 函数的跨周期流转机制

前面分析了 `useEffect` 在 render 和 commit 阶段的完整流程，但还有一个核心问题：当前渲染周期要执行的 destroy 函数从哪里来？它如何从上一个渲染周期传递到当前周期？这揭示了 React Hooks 架构中最精妙的设计。

核心机制很简单：第 N 次渲染的 `create()` 返回值，就是第 N+1 次渲染要执行的 `destroy()` 函数。这个赋值发生在 commit 阶段：

```ts
function commitHookEffectListMount(flags, finishedWork) {
  const lastEffect = finishedWork.updateQueue?.lastEffect;
  if (lastEffect !== null) {
    let effect = lastEffect.next;
    do {
      if ((effect.tag & flags) === flags) {
        // 核心：create 返回值保存为下次的 destroy
        effect.destroy = effect.create();
      }
      effect = effect.next;
    } while (effect !== lastEffect.next);
  }
}
```

`effect.destroy = create()` 执行当前周期的 create 函数，将返回的清理函数保存到 effect 对象的 destroy 属性。问题是，这个 destroy 如何在下次渲染时被获取？答案在 React 的双缓冲机制中。

下面通过三个渲染周期展示 destroy 函数的完整流转过程：

第一次渲染（Mount）：

![20260109222314](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109222314.png)

首次挂载时，effect 的 destroy 初始为 undefined。在 commit 阶段执行 create 函数后，将返回的 cleanup1 保存到 effect.destroy，这个清理函数会在下次更新时使用。

第二次渲染（Update）：

![20260109222336](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109222336.png)

更新时，render 阶段从 current Fiber 的 effect 中提取上次保存的 cleanup1，赋值给新 effect 的 destroy。commit 阶段先执行 cleanup1 清理，再执行 create2 创建新副作用，将返回的 cleanup2 保存供下次使用。

第三次渲染（Update）：

![20260109222709](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109222709.png)

第三次更新重复相同的模式：从 current Fiber 提取 cleanup2，执行清理后创建新副作用，保存 cleanup3 供后续使用。

通过这三个周期可以看到，每个渲染周期的 create 返回值都会成为下一个周期的 destroy 函数。destroy 函数跨周期传递的关键在于 React 的双缓冲机制。

在理解双缓冲之前，我们先看 Fiber 节点的完整结构。每个 Fiber 节点都是通过 `FiberNode` 构造函数创建的：

```ts
// 源码位置：react-reconciler/src/ReactFiber.old.js
function FiberNode(
  tag: WorkTag,
  pendingProps: mixed,
  key: null | string,
  mode: TypeOfMode
) {
  // Instance 实例相关
  this.tag = tag; // 对应组件的类型（如 FunctionComponent、ClassComponent）
  this.key = key; // key 属性
  this.elementType = null; // 元素类型
  this.type = null; // 函数组件或者类组件
  this.stateNode = null; // 真实 DOM 节点

  // Fiber 树形结构
  this.return = null; // 指向父节点
  this.child = null; // 指向子节点
  this.sibling = null; // 指向兄弟节点
  this.index = 0; // 如果父节点下的子节点是数组，结合 key 做 diff

  this.ref = null; // ref 引用

  // 状态相关
  this.pendingProps = pendingProps; // 新的 props
  this.memoizedProps = null; // 上次渲染的 props
  this.updateQueue = null; // fiber 上的更新队列
  this.memoizedState = null; // 对应 memoizedProps，上次渲染的 state
  this.dependencies = null; // 依赖项（context、订阅等）
  this.mode = mode; // 表示当前组件及其子组件的渲染方式

  // Effects 副作用
  this.flags = NoFlags; // 用于记录 fiber 的状态（删除、新增、替换等）
  this.subtreeFlags = NoFlags; // 当前子节点的副作用状态
  this.deletions = null; // 删除的子节点的 fiber

  // 优先级
  this.lanes = NoLanes; // 当前 fiber 的优先级
  this.childLanes = NoLanes; // 子树的优先级

  // 双缓冲指针（核心）
  this.alternate = null; // current 树和 workInProgress 树之间的相互引用
}
```

其中最关键的就是 `alternate` 属性。在源码的 `createWorkInProgress` 函数中有完整的双缓冲实现和注释：

```ts
// 源码位置：react-reconciler/src/ReactFiber.old.js
// This is used to create an alternate fiber to do work on.
export function createWorkInProgress(current: Fiber, pendingProps: any): Fiber {
  let workInProgress = current.alternate;

  if (workInProgress === null) {
    // We use a double buffering pooling technique because we know that we'll
    // only ever need at most two versions of a tree. We pool the "other" unused
    // node that we're free to reuse. This is lazily created to avoid allocating
    // extra objects for things that are never updated. It also allow us to
    // reclaim the extra memory if needed.
    workInProgress = createFiber(
      current.tag,
      pendingProps,
      current.key,
      current.mode
    );
    workInProgress.elementType = current.elementType;
    workInProgress.type = current.type;
    workInProgress.stateNode = current.stateNode;

    // 建立双向连接
    workInProgress.alternate = current;
    current.alternate = workInProgress;
  } else {
    // 已经存在 alternate，复用并重置部分属性
    workInProgress.pendingProps = pendingProps;
    workInProgress.type = current.type;
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;
  }

  // 从 current 复制其他属性
  workInProgress.flags = current.flags & StaticMask;
  workInProgress.childLanes = current.childLanes;
  workInProgress.lanes = current.lanes;
  workInProgress.child = current.child;
  workInProgress.memoizedProps = current.memoizedProps;
  workInProgress.memoizedState = current.memoizedState;
  workInProgress.updateQueue = current.updateQueue;

  // 克隆 dependencies 对象（在 render 阶段会被修改，不能共享）
  const currentDependencies = current.dependencies;
  workInProgress.dependencies =
    currentDependencies === null
      ? null
      : {
          lanes: currentDependencies.lanes,
          firstContext: currentDependencies.firstContext,
        };

  workInProgress.sibling = current.sibling;
  workInProgress.index = current.index;
  workInProgress.ref = current.ref;

  return workInProgress;
}
```

这段源码清楚地说明了双缓冲的核心思想：React 最多只需要两个版本的 Fiber 树，因此可以复用另一棵未使用的树。首次创建 `alternate` 是延迟的（lazily created），避免为从不更新的节点分配额外对象，同时也能在需要时回收额外的内存。

React 维护 current tree 和 workInProgress tree 两棵 Fiber 树，通过 `alternate` 属性互相连接（详见 `createRoot.md` 的双缓存 Fiber 树章节）。更新完成后通过切换 current 指针实现树的交替复用。

有了双缓冲机制的基础，我们来看 destroy 函数的具体流转过程。在 update 阶段，`updateWorkInProgressHook` 函数会复用上一次的 Hook 对象：

```ts
// 源码位置：react-reconciler/src/ReactFiberHooks.old.js
function updateWorkInProgressHook(): Hook {
  // 步骤1：通过 currentlyRenderingFiber.alternate 访问上一次的 Fiber 树
  let nextCurrentHook: null | Hook;
  if (currentHook === null) {
    // 这是组件中的第一个 Hook
    const current = currentlyRenderingFiber.alternate; // 获取 current fiber
    if (current !== null) {
      nextCurrentHook = current.memoizedState; // 获取上一次的 Hook 链表头
    } else {
      nextCurrentHook = null;
    }
  } else {
    // 不是第一个 Hook，从链表中获取下一个
    nextCurrentHook = currentHook.next;
  }

  // 步骤2：浅拷贝旧 Hook 对象创建新 Hook 对象
  const newHook: Hook = {
    memoizedState: nextCurrentHook.memoizedState, // 浅拷贝，引用传递
    baseState: nextCurrentHook.baseState,
    baseQueue: nextCurrentHook.baseQueue,
    queue: nextCurrentHook.queue,
    next: null,
  };

  // 步骤3：将新 Hook 添加到 workInProgress fiber 的 Hook 链表
  if (workInProgressHook === null) {
    // 这是第一个 Hook，设置为链表头
    currentlyRenderingFiber.memoizedState = workInProgressHook = newHook;
  } else {
    // 添加到链表末尾
    workInProgressHook = workInProgressHook.next = newHook;
  }

  currentHook = nextCurrentHook;
  return workInProgressHook;
}
```

关键点在步骤 2：`memoizedState` 是通过浅拷贝（引用传递）的方式赋值的。对于 `useEffect` 来说，`hook.memoizedState` 就是 Effect 对象，这意味着 Effect 对象上的 `destroy` 函数也被传递到了新的 Hook 对象上。这个过程利用了双缓冲机制，通过 `currentlyRenderingFiber.alternate` 访问上一次渲染的 Fiber 节点，从而获取到上一次的 Effect 对象。

为了更清楚地理解这个过程，我们需要明白 JavaScript 中对象引用的本质。当 `updateWorkInProgressHook` 执行浅拷贝时：

```typescript
// React 源码中的实际操作
const currentHook = {
  memoizedState: effectObject, // 指向上次创建的 Effect 对象
  baseState: null,
  baseQueue: null,
  queue: null,
  next: hookNext,
};

// 浅拷贝创建新 Hook
const newHook = {
  memoizedState: currentHook.memoizedState, // 复制的是引用，不是值
  baseState: currentHook.baseState,
  baseQueue: currentHook.baseQueue,
  queue: currentHook.queue,
  next: null,
};

// 验证：两个 Hook 的 memoizedState 指向同一个 Effect 对象
console.log(newHook.memoizedState === currentHook.memoizedState); // true
console.log(newHook.memoizedState.destroy); // 访问到上次保存的 destroy 函数
```

这个过程可以用内存地址来理解：

```typescript
// 假设上次 Commit 阶段保存的 Effect 对象在内存地址 0x001
const effectObject = {
  // 内存地址：0x001
  tag: HookPassive | HookHasEffect,
  create: fn1,
  destroy: cleanup1, // 上次 create 返回的清理函数
  deps: [count],
  next: effectObject,
};

// currentHook.memoizedState 存储的是地址：0x001
// newHook.memoizedState 复制的也是地址：0x001
// 所以两者访问的是同一个 Effect 对象
```

这意味着在 Render 阶段结束时，虽然创建了新的 Hook 对象，但新旧 Hook 对象的 `memoizedState` 都指向同一个 Effect 对象。这个 Effect 对象在上一次 Commit 阶段已经被赋值了 `destroy` 函数，因此新的 Hook 对象自然也能访问到这个 `destroy` 函数。

但是要注意，虽然 Hook 对象浅拷贝后可以访问到旧的 Effect 对象，但在 `updateEffectImpl` 中，React 实际上会创建一个全新的 Effect 对象，只是会将旧 Effect 对象的 `destroy` 函数提取出来，作为参数传给新 Effect 对象：

```typescript
// 源码位置：react-reconciler/src/ReactFiberHooks.old.js
function updateEffectImpl(fiberFlags, hookFlags, create, deps): void {
  const hook = updateWorkInProgressHook(); // 获取复用的 Hook
  const nextDeps = deps === undefined ? null : deps;
  let destroy = undefined;

  if (currentHook !== null) {
    const prevEffect = currentHook.memoizedState; // 获取旧 Effect 对象（内存地址 0x001）
    destroy = prevEffect.destroy; // 提取 destroy 函数

    if (nextDeps !== null) {
      const prevDeps = prevEffect.deps;
      if (areHookInputsEqual(nextDeps, prevDeps)) {
        // 依赖未变化，创建不带 HookHasEffect 标记的 Effect
        hook.memoizedState = pushEffect(hookFlags, create, destroy, nextDeps);
        return;
      }
    }
  }

  // 依赖变化，创建新的 Effect 对象（新的内存地址 0x002）
  currentlyRenderingFiber.flags |= fiberFlags;
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags, // 带上 HookHasEffect 标记
    create, // 新的 create 函数
    destroy, // 旧的 destroy 函数（从 0x001 提取的）
    nextDeps // 新的依赖数组
  );
}
```

理解了双缓存机制后，我们来看 destroy 函数在两次渲染之间的完整流转过程。这个过程展示了 React 如何通过 alternate 指针巧妙地实现清理函数的跨周期传递：

![20260109223459](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109223459.png)

从这个流程图可以看到，destroy 函数的传递链路非常清晰：第 N 次渲染的 commit 阶段执行 fn1 并保存 cleanup1 到 currentFiber 的 Effect 对象中，第 N+1 次渲染的 render 阶段通过 alternate 指针访问 currentFiber 获取 cleanup1，将其赋值给新 Effect2 对象的 destroy 属性，commit 阶段先执行 cleanup1 清理旧副作用，再执行 fn2 创建新副作用并保存 cleanup2。整个过程形成了一个完美的闭环，每次渲染都能准确获取上一次的清理函数。

下面通过具体的代码示例来看完整的渲染周期流程。在首次渲染（Mount 阶段）时，Render 阶段会创建 Effect 对象，此时 `destroy` 初始为 `undefined`：

```typescript
// 源码位置：react-reconciler/src/ReactFiberHooks.old.js
// mountEffectImpl 函数中
function mountEffectImpl(fiberFlags, hookFlags, create, deps): void {
  const hook = mountWorkInProgressHook(); // 创建新 Hook
  const nextDeps = deps === undefined ? null : deps;
  currentlyRenderingFiber.flags |= fiberFlags;

  // Render 阶段：创建 Effect 对象
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create,
    undefined, // mount 阶段 destroy 为 undefined
    nextDeps
  );
}

// 源码位置：react-reconciler/src/ReactFiberCommitWork.old.js
// commitHookEffectListMount 函数中
function commitHookEffectListMount(flags: HookFlags, finishedWork: Fiber) {
  const updateQueue = finishedWork.updateQueue;
  const lastEffect = updateQueue !== null ? updateQueue.lastEffect : null;
  if (lastEffect !== null) {
    const firstEffect = lastEffect.next;
    let effect = firstEffect;
    do {
      if ((effect.tag & flags) === flags) {
        const create = effect.create;
        // Commit 阶段：执行 create，保存返回的清理函数
        effect.destroy = create();
      }
      effect = effect.next;
    } while (effect !== firstEffect);
  }
}
```

在更新渲染（Update 阶段）且依赖项发生变化时，Render 阶段会从上一次的 Effect 对象中提取 `destroy`，然后创建新的 Effect 对象：

```typescript
// 源码位置：react-reconciler/src/ReactFiberHooks.old.js
// updateEffectImpl 函数中（前面已展示过完整版）
function updateEffectImpl(fiberFlags, hookFlags, create, deps): void {
  const hook = updateWorkInProgressHook();
  const nextDeps = deps === undefined ? null : deps;
  let destroy = undefined;

  if (currentHook !== null) {
    const prevEffect = currentHook.memoizedState;
    destroy = prevEffect.destroy; // 提取上次 create 的返回值

    if (nextDeps !== null) {
      const prevDeps = prevEffect.deps;
      if (areHookInputsEqual(nextDeps, prevDeps)) {
        // 依赖未变化，创建不带 HookHasEffect 的 Effect
        hook.memoizedState = pushEffect(hookFlags, create, destroy, nextDeps);
        return;
      }
    }
  }

  // Render 阶段：依赖变化，创建带 HookHasEffect 的 Effect
  currentlyRenderingFiber.flags |= fiberFlags;
  hook.memoizedState = pushEffect(
    HookHasEffect | hookFlags,
    create, // 新的 create
    destroy, // 旧的 destroy
    nextDeps
  );
}

// 源码位置：react-reconciler/src/ReactFiberCommitWork.old.js
// Commit 阶段分两步执行

// 步骤1：commitPassiveUnmountEffects 中调用 commitHookEffectListUnmount
function commitHookEffectListUnmount(
  flags,
  finishedWork,
  nearestMountedAncestor
) {
  // ... 遍历 Effect 链表
  if ((effect.tag & flags) === flags) {
    const destroy = effect.destroy;
    effect.destroy = undefined;
    if (destroy !== undefined) {
      // 执行旧的 destroy
      safelyCallDestroy(finishedWork, nearestMountedAncestor, destroy);
    }
  }
}

// 步骤2：commitPassiveMountEffects 中调用 commitHookEffectListMount
// 执行新的 create（见上面 mount 阶段的代码）
effect.destroy = create();
```

当依赖项未变化时，React 会进行优化，跳过 effect 的执行，但仍然会创建 Effect 对象以保持链表结构完整。这个逻辑已经包含在上面的 `updateEffectImpl` 中：

```typescript
// 源码位置：react-reconciler/src/ReactFiberHooks.old.js
if (areHookInputsEqual(nextDeps, prevDeps)) {
  // 创建 Effect 但不加 HookHasEffect 标记
  hook.memoizedState = pushEffect(
    hookFlags, // 注意：没有 HookHasEffect，Commit 阶段会跳过
    create,
    destroy, // 保留旧 destroy
    nextDeps
  );
  return;
}
```

这样做有两个好处：保持 Effect 循环链表的节点数量一致，简化遍历逻辑；保留 destroy 函数，下次依赖变化时可以正确清理。

组件卸载时，所有 effect 的 destroy 函数都会被执行。这个清理操作发生在 Mutation 阶段的 `commitDeletionEffectsOnFiber` 函数中。这个函数通过 `switch` 语句处理不同类型的 Fiber 节点：

```typescript
// 源码位置：react-reconciler/src/ReactFiberCommitWork.old.js
function commitDeletionEffectsOnFiber(
  finishedRoot: FiberRoot,
  nearestMountedAncestor: Fiber,
  deletedFiber: Fiber
) {
  onCommitUnmount(deletedFiber);

  switch (deletedFiber.tag) {
    case FunctionComponent:
    case ForwardRef:
    case MemoComponent:
    case SimpleMemoComponent: {
      // 检查是否在 Offscreen 隐藏的子树中
      if (!offscreenSubtreeWasHidden) {
        const updateQueue: FunctionComponentUpdateQueue | null =
          (deletedFiber.updateQueue: any);

        if (updateQueue !== null) {
          const lastEffect = updateQueue.lastEffect;
          if (lastEffect !== null) {
            const firstEffect = lastEffect.next;
            let effect = firstEffect;

            // 遍历 Effect 循环链表
            do {
              const { destroy, tag } = effect;
              if (destroy !== undefined) {
                // useInsertionEffect 的清理（React 18+）
                if ((tag & HookInsertion) !== NoHookEffect) {
                  safelyCallDestroy(
                    deletedFiber,
                    nearestMountedAncestor,
                    destroy
                  );
                }
                // useLayoutEffect 的清理（同步执行）
                else if ((tag & HookLayout) !== NoHookEffect) {
                  if (enableSchedulingProfiler) {
                    markComponentLayoutEffectUnmountStarted(deletedFiber);
                  }

                  // 性能分析模式下记录执行时间
                  if (
                    enableProfilerTimer &&
                    enableProfilerCommitHooks &&
                    deletedFiber.mode & ProfileMode
                  ) {
                    startLayoutEffectTimer();
                    safelyCallDestroy(
                      deletedFiber,
                      nearestMountedAncestor,
                      destroy
                    );
                    recordLayoutEffectDuration(deletedFiber);
                  } else {
                    safelyCallDestroy(
                      deletedFiber,
                      nearestMountedAncestor,
                      destroy
                    );
                  }

                  if (enableSchedulingProfiler) {
                    markComponentLayoutEffectUnmountStopped();
                  }
                }
                // 注意：useEffect (HookPassive) 的清理不在这里处理
                // 而是通过 schedulePassiveEffects 调度到 Passive 阶段异步执行
              }
              effect = effect.next;
            } while (effect !== firstEffect);
          }
        }
      }

      // 递归处理子节点
      recursivelyTraverseDeletionEffects(
        finishedRoot,
        nearestMountedAncestor,
        deletedFiber
      );
      return;
    }

    case ClassComponent: {
      if (!offscreenSubtreeWasHidden) {
        safelyDetachRef(deletedFiber, nearestMountedAncestor);
        const instance = deletedFiber.stateNode;
        // 调用类组件的 componentWillUnmount 生命周期
        if (typeof instance.componentWillUnmount === 'function') {
          safelyCallComponentWillUnmount(
            deletedFiber,
            nearestMountedAncestor,
            instance
          );
        }
      }
      recursivelyTraverseDeletionEffects(
        finishedRoot,
        nearestMountedAncestor,
        deletedFiber
      );
      return;
    }

    // ... 其他类型的 Fiber 处理（HostComponent、HostPortal 等）
  }
}
```

从真实源码可以看出几个关键点：

第一，不同类型的 Hook 有不同的清理时机。`useInsertionEffect` 和 `useLayoutEffect` 的 destroy 函数在 Mutation 阶段同步执行，通过 `safelyCallDestroy` 立即调用。而 `useEffect` 的 destroy 函数不在这里处理，它会在之前的 Before Mutation 阶段被调度，然后在 Passive 阶段异步执行。

第二，`offscreenSubtreeWasHidden` 标志用于判断是否在 Offscreen 组件隐藏的子树中。如果子树已经被隐藏（例如使用 Suspense），那么其 effect 可能已经被卸载过了，避免重复执行。

第三，性能分析模式下，React 会记录每个 effect 清理函数的执行时间。通过 `startLayoutEffectTimer` 和 `recordLayoutEffectDuration` 来追踪性能数据，这对于 React DevTools 的 Profiler 功能至关重要。

第四，`safelyCallDestroy` 函数内部包裹了 `try-catch`，确保某个 destroy 函数出错不会影响其他 destroy 函数的执行：

```typescript
function safelyCallDestroy(
  current: Fiber,
  nearestMountedAncestor: Fiber | null,
  destroy: () => void
) {
  try {
    destroy();
  } catch (error) {
    captureCommitPhaseError(current, nearestMountedAncestor, error);
  }
}
```

第五，函数组件、ForwardRef、MemoComponent、SimpleMemoComponent 都使用相同的清理逻辑，因为它们本质上都是函数组件，都可能包含 Hooks。

无论依赖项是什么，组件卸载时所有 effect 的 destroy 都会被执行。即使组件已经卸载，destroy 函数仍能访问其闭包中的变量，完成资源清理。这种设计确保了副作用能够被正确清理，避免内存泄漏。

理解了基本流程后，我们需要关注一个非常重要的知识点：闭包捕获的时机。每个 destroy 函数执行时，访问的是创建时的变量值，而不是执行时的值。下面通过一个示例来说明：

```typescript
function Counter() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    console.log(`Effect: count = ${count}`);
    return () => {
      console.log(`Cleanup: count = ${count}`); // 捕获创建时的 count
    };
  }, [count]);

  return <button onClick={() => setCount(count + 1)}>{count}</button>;
}

// 第1次渲染: count = 0
//   Effect: count = 0
// 第2次渲染: count = 1
//   Cleanup: count = 0  ← 这是上一次的 count
//   Effect: count = 1
```

这个行为的根源在于 JavaScript 的闭包机制。在第 1 次渲染时，create 函数被创建，它的闭包捕获了 `count = 0`。这个函数执行后返回 destroy 函数，destroy 函数的闭包同样捕获了 `count = 0`。到了第 2 次渲染，虽然 count 已经变成了 1，但第 1 次创建的 destroy 函数的闭包仍然是 `count = 0`，所以执行时输出的是旧值。

React 将 effect 执行严格分为两个阶段：Unmount 阶段先执行所有组件的 destroy（`commitPassiveUnmountEffects`），Mount 阶段再执行所有组件的 create（`commitPassiveMountEffects`）。这样设计有三个重要原因：

第一，避免访问已清理的资源。所有 destroy 执行完后，再执行所有 create，确保不会在清理过程中访问到新 effect 修改的资源。

第二，错误隔离。某个 effect 出错不会影响其他 effect 的执行，每个 effect 的执行都被包裹在 `try-catch` 中。

第三，执行顺序可预测。开发者可以明确知道清理和创建的执行顺序，便于调试和理解代码行为。

通过理解 effect 函数的流转机制，我们可以更好地理解和避免常见的闭包陷阱。下面是一个经典的闭包陷阱示例：

```typescript
function Timer() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      // 陷阱：这里的 count 永远是 0
      console.log("count =", count);
      setCount(count + 1); // 每次都是 0 + 1 = 1
    }, 1000);

    return () => clearInterval(timer);
  }, []); // 空依赖数组

  return <div>{count}</div>;
}
```

问题的根源在于：闭包捕获了初始渲染时的 count 值（0），而空依赖数组导致 effect 不会重新执行，所以定时器回调内部永远访问的是初始值。即使 `setCount` 触发了重渲染，count 状态更新为 1，但定时器回调函数的闭包仍然是初始创建时的 `count = 0`。

解决这个问题有两种方案。方案一是添加依赖项：

```typescript
useEffect(() => {
  const timer = setInterval(() => {
    setCount(count + 1);
  }, 1000);
  return () => clearInterval(timer);
}, [count]); // 依赖 count，每次变化重新创建定时器
```

这种方案的缺点是每次 count 变化都会清除并重新创建定时器，如果变化频繁，会影响性能。

方案二是使用函数式更新（推荐）：

```typescript
useEffect(() => {
  const timer = setInterval(() => {
    setCount((prevCount) => prevCount + 1); // 使用最新的 count
  }, 1000);
  return () => clearInterval(timer);
}, []); // 空依赖，定时器只创建一次
```

这种方案的优点是定时器只创建一次，性能更好。函数式更新会接收当前最新的 state 值作为参数，避免了闭包陷阱。

让我们通过几个实战案例来巩固对流转机制的理解。

案例一：防止数据获取竞态问题。当用户快速切换时，可能会触发多个网络请求，如果不加控制，后发出的请求可能先返回，导致数据混乱：

```typescript
function DataFetcher({ userId }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false; // 闭包捕获这个标志
    setLoading(true);

    fetch(`/api/user/${userId}`)
      .then((res) => res.json())
      .then((userData) => {
        if (!cancelled) {
          // 检查请求是否已过时
          setData(userData);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error(err);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true; // 清理函数设置标志，阻止过时请求更新状态
    };
  }, [userId]);

  return <div>{loading ? "Loading..." : data.name}</div>;
}

// 执行时序（快速切换 userId: 1 -> 2 -> 3）
// userId=1: 开始请求1，cancelled1 = false
// userId=2: cleanup1 执行(cancelled1 = true)，开始请求2，cancelled2 = false
//          （即使请求1返回，cancelled1 为 true，不会更新状态）
// userId=3: cleanup2 执行(cancelled2 = true)，开始请求3，cancelled3 = false
//          （只有请求3能更新状态）
```

每个 cleanup 函数的闭包捕获的是对应渲染周期的 `cancelled` 变量，确保能正确清理对应周期创建的副作用。

案例二：WebSocket 订阅管理。切换房间时需要关闭旧连接，建立新连接：

```typescript
function ChatRoom({ roomId }) {
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    const ws = new WebSocket(`ws://server/room/${roomId}`);

    ws.onopen = () => {
      console.log(`连接到房间 ${roomId}`);
    };

    ws.onmessage = (event) => {
      setMessages((prev) => [...prev, event.data]);
    };

    ws.onerror = (error) => {
      console.error(`房间 ${roomId} 连接错误:`, error);
    };

    return () => {
      console.log(`断开房间 ${roomId} 的连接`);
      ws.close(); // 清理 WebSocket 连接
    };
  }, [roomId]);

  return (
    <div>
      {messages.map((m) => (
        <p key={m.id}>{m.text}</p>
      ))}
    </div>
  );
}

// 切换房间时的执行顺序
// roomId 从 1 变为 2：
//   1. cleanup 执行，关闭 roomId=1 的连接
//   2. create 执行，建立 roomId=2 的连接
```

cleanup 函数的闭包捕获的是创建时的 `roomId` 和 `ws` 实例，因此能够关闭正确的连接，避免内存泄漏和消息混乱。

案例三：事件监听器的清理。组件挂载时添加事件监听器，卸载时必须移除，否则会造成内存泄漏：

```tsx
function MouseTracker() {
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e) => {
      setPosition({ x: e.clientX, y: e.clientY });
    };

    window.addEventListener("mousemove", handleMouseMove);
    console.log("添加事件监听器");

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      console.log("移除事件监听器");
    };
  }, []); // 空依赖，只在 mount/unmount 时执行

  return (
    <div>
      鼠标位置: ({position.x}, {position.y})
    </div>
  );
}
```

cleanup 函数的闭包捕获的是 `handleMouseMove` 函数的引用，组件卸载时能够移除正确的监听器。如果不清理，即使组件已经卸载，事件监听器仍然存在，每次鼠标移动都会执行回调，造成内存泄漏。

理解了实际应用场景后，下面通过三个阶段的流程图来展示 destroy 函数的完整生命周期：

第一阶段：首次渲染创建副作用

![20260109223931](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109223931.png)

首次渲染时，Render 阶段调用 `mountEffect` 创建 Effect 对象，此时 destroy 为 undefined。Commit 阶段的 Before Mutation 子阶段调度 `flushPassiveEffects`，在浏览器渲染后异步执行 Passive 阶段。Passive 阶段遍历 Effect 链表，执行 create 函数并将返回的清理函数保存到 effect.destroy，最终存储在 currentFiber 中供下次更新使用。

第二阶段：更新时清理旧副作用并创建新副作用

![20260109224005](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109224005.png)

更新时，Render 阶段调用 `updateEffect`，通过 `updateWorkInProgressHook` 浅拷贝旧 Hook，从 currentHook.memoizedState 提取旧 Effect 对象，获取上次保存的 cleanup1 函数，将其赋值给新 Effect 对象的 destroy 属性。Commit 阶段调度 Passive 效果，先执行 `commitPassiveUnmountEffects` 清理阶段，调用 cleanup1 清理旧副作用，再执行 `commitPassiveMountEffects` 挂载阶段，调用 create2 创建新副作用并保存 cleanup2 供下次使用。

第三阶段：组件卸载时的清理

![20260109224045](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260109224045.png)

组件卸载时，Mutation 阶段调用 `commitDeletionEffects` 处理删除操作。通过 switch 判断 Fiber 类型，对于 FunctionComponent 遍历其 Effect 链表，根据 effect.tag 区分不同类型的 Hook。`HookInsertion` 和 `HookLayout` 在 Mutation 阶段同步执行清理，调用 `safelyCallDestroy` 执行 destroy 函数。`HookPassive` 的清理已在 Before Mutation 阶段调度，会在浏览器渲染后异步执行。整个过程确保所有副作用都能被正确清理，避免内存泄漏。

React 通过 `fiber.alternate` 双缓冲技术连接 current 和 workInProgress 树，实现跨周期的数据访问。Hook 的 `memoizedState` 采用引用传递和浅拷贝，新 Hook 指向旧 Effect 对象的内存地址，高效获取 destroy 函数。执行时严格遵循先 Unmount 后 Mount 的顺序，所有 destroy 调用都用 try-catch 包裹保证可靠性。不同类型的 Hook 有不同的执行时机，`useInsertionEffect` 和 `useLayoutEffect` 同步执行，`useEffect` 异步执行。destroy 函数通过闭包捕获创建时的变量值，确保清理时访问正确的上下文。

## 总结

React Hooks 基于 Fiber 架构，通过链表结构管理所有 Hooks。每个函数组件的 Fiber 节点通过 `memoizedState` 指向 Hook 链表，每个 Hook 通过 `next` 指针串联。`useEffect` 等副作用 Hook 除了在 Hook 链表中，还会在 `fiber.updateQueue` 中形成独立的 Effect 循环链表，专门用于 commit 阶段批量执行。

Render 阶段是唯一可以被中断的阶段，通过 Scheduler 实现时间切片。这个阶段调用函数组件，执行所有 Hooks，构建 Hook 链表和 Effect 链表，但不执行副作用。mount 时创建新 Hook 和 Effect，tag 带 `HookHasEffect` 确保执行；update 时复用旧 Hook，通过 `Object.is` 浅比较依赖，变化才添加 `HookHasEffect` 标记。整个过程是纯计算，可以安全打断和恢复，支持并发渲染。

Commit 阶段必须同步不可中断地执行，确保 DOM 和状态一致性。分为三个子阶段：Before Mutation 在 DOM 变更前调度 `useEffect`（通过 Scheduler 异步执行），调用 `getSnapshotBeforeUpdate`；Mutation 执行真正的 DOM 操作（插入、更新、删除），`useInsertionEffect` 和 `useLayoutEffect` 的 destroy 在此同步执行，结束后切换 current Fiber 树；Layout 在 DOM 更新后、浏览器绘制前同步执行 `useLayoutEffect` 回调（会阻塞渲染），调用类组件生命周期，附加 ref。

`useEffect` 在 Before Mutation 阶段被调度，在浏览器渲染完成后异步执行。先执行 `commitPassiveUnmountEffects` 清理阶段，再执行 `commitPassiveMountEffects` 挂载阶段。不会阻塞渲染，但可能看到闪烁。`useLayoutEffect` 同步执行会阻塞渲染，但能避免闪烁。

React 维护 current 和 workInProgress 两棵 Fiber 树，通过 `alternate` 互相连接。第 N 次渲染的 commit 阶段执行 create 并保存 cleanup 到 current tree。第 N+1 次渲染的 render 阶段通过 `alternate` 访问 current tree，浅拷贝 Hook 的 `memoizedState`（引用传递），提取旧 destroy 赋给新 Effect。commit 阶段先执行旧 destroy 清理，再执行新 create 并保存新 destroy。闭包捕获创建时的变量值，确保清理正确的资源。


## 学习导航

- 上一篇：[16. Reconciler 与 Scheduler 的协作——时间切片与可中断渲染](../04-调度与协调/16-Reconciler-与-Scheduler-的协作-时间切片与可中断渲染.md)
- 下一篇：[18. useState 源码解析](18-useState-源码解析.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
