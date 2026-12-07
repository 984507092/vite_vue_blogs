---
title: "虚拟DOM"
description: "React 源码系列第 13 篇：虚拟DOM。保留来源正文，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码/13. 虚拟DOM.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# 虚拟DOM

<MechanismDiagram id="react-keyed-state-identity" title="React身份：状态归属于树中的位置与key" />

**读图：** 左列先比较同一父级中的元素类型与 key；可匹配时 React 尝试复用已有组件身份，仍需重新计算本轮输出。右列展示不能匹配时的卸载与挂载，旧 Hook 状态和外部订阅应随旧身份清理。列表索引作为 key 在重排时可能把另一项数据交给原来的实例，导致输入草稿或局部状态串项。key 不会作为普通 prop 自动传给组件，也不是跨父级移动的通用保留凭证。

> **来源说明**：本页整理自用户提供的本地资料「13. 虚拟DOM.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在前面的章节里，我们已经了解到 React 的 Scheduler 调度器，它负责决定任务的执行时机、管理优先级，并在必要时中断与恢复，以保证页面的流畅性。

但仅有调度器还不够——真正影响用户体验的关键在于 UI 的更新效率。如果在调度过程中直接、频繁地操作 DOM，就会带来性能开销和更新冗余的问题。

1. DOM 操作代价高昂：浏览器的 DOM 是一个庞大且复杂的对象结构，每次修改都会触发重排或重绘。频繁操作会导致性能下降。

2. 难以精确控制更新范围：直接操作 DOM 时，我们很难判断某个更新是否真的必要，常常会导致「全量更新」，浪费计算资源。

3. 缺乏中间层抽象：如果没有一个「中间层」来管理 UI 的状态与变化，调度器即使能切分任务，也无法高效地对比新旧 UI 的差异。

于是，React 引入了 虚拟 DOM（Virtual DOM）：它是运行在 JS 层的轻量对象，用来描述 UI 的理想状态。React 会先在虚拟 DOM 上进行计算和比对，再决定如何最小化地更新真实 DOM。

## 直接操作 DOM 带来的问题

先看一段代码：

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Document</title>
  </head>
  <body>
    <ul id="list"></ul>
    <button id="add-item">Add Item</button>

    <script>
      const list = document.getElementById("list");
      let itemCount = 0;

      document.getElementById("add-item").addEventListener("click", () => {
        itemCount++;

        // 每次都重新渲染整个列表
        list.innerHTML = ""; // 清空列表
        for (let i = 0; i < itemCount; i++) {
          const li = document.createElement("li");
          li.textContent = "Item " + (i + 1);
          list.appendChild(li);
        }
      });
    </script>
  </body>
</html>
```

在这个例子里，每次点击按钮时，都会清空整个列表并重新渲染，即使我们只是新增了一项。这种频繁、重复的 DOM 操作不仅效率低，还会触发浏览器的 重排（Reflow） 和 重绘（Repaint），阻塞主线程，从而导致页面卡顿。随着应用规模增大，这种问题会被放大，严重影响性能。

再看另一个例子，我们仅仅创建一个简单的 `div` 元素：

```js
const div = document.createElement("div");
const items = [];

for (let item in div) {
  items.push(item);
}

console.log(items.join(" | "));
```

可以看到，一个 `div` 元素就自带了大量属性和方法：

![20240829221618](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240829221618.png)

这说明每次 DOM 创建和更新背后，都有相当可观的开销。如果页面中有成千上万个节点，频繁操作 DOM 的代价可想而知。

总结几点问题：

1. DOM 操作代价高昂，而 JS 的执行效率相对更高。

2. 不应“推倒重来”，而是尽可能减少和优化 DOM 更新。

3. 项目越复杂，DOM 更新带来的性能问题越严重。

4. 虚拟 DOM（Virtual DOM, VDOM） 的出现正是为了解决这些问题。

5. 通过 在 JS 层做对比计算，只把真正变化的部分同步到真实 DOM，从而显著提升性能。

## 虚拟 DOM 真的就天下无敌吗？

虚拟 DOM 并不是“性能万能药”。它的核心价值在于 简化复杂 UI 更新的管理，并提供跨平台的能力，而不仅仅是单纯追求操作速度。

### 命令式 vs 声明式

直接操作 DOM 属于命令式编程，开发者需要一步步告诉浏览器“怎么做”，例如手动查找节点、修改属性或插入元素。而虚拟 DOM 则采用声明式编程，开发者只需描述“界面在某种状态下应该是什么样”，至于如何高效地更新 DOM，则交由框架自动完成。

### 性能与优化

直接操作 DOM 时，性能优化几乎完全依赖开发者本身，稍有不慎就会造成冗余更新，频繁触发重排和重绘。而虚拟 DOM 的优势在于通过 Diff 算法减少真实 DOM 操作，并能自动进行批量更新，不过这同时也带来了额外的计算开销。

值得注意的是，近年来一些“无虚拟 DOM 框架”也在兴起，例如 Svelte 通过编译期生成最优 DOM 操作代码，SolidJS 借助细粒度响应式更新，直接跳过整棵虚拟树的对比，同样能够获得非常优秀的性能表现。

### 跨平台能力

虚拟 DOM 的抽象层让 React 不再局限于浏览器：

- React Native (RN)：虚拟 DOM 不直接对应浏览器 DOM，而是映射到原生组件，从而实现“一套逻辑，多端运行”。

- SSR（服务端渲染）：虚拟 DOM 可以在服务端生成 HTML，再传递到客户端进行 Hydration（水合），从而提升首屏速度，并兼顾 SEO。

- 同构渲染：虚拟 DOM 在服务端和客户端都能运行，保证一致性，简化复杂应用的开发模式。

### 开发效率与维护性

虚拟 DOM 的优势更多体现在 抽象和工程化：

- 提供清晰的状态管理模式（useState、Redux、Context 等）；

- 代码更简洁，专注于业务逻辑，而不是底层 DOM；

- 适合复杂、多人协作的大型应用。

### 小结

虚拟 DOM 并不是“天下无敌”的性能方案，它解决的是 UI 更新的可维护性、跨平台适配 和 通用优化 问题。
它的存在让 React 能够同时支持 浏览器端、服务端和原生端，这也是其生态繁荣的重要原因。
至于极致性能，现代框架也在探索“无虚拟 DOM”的路线。但在 React 体系下，虚拟 DOM + Fiber 依旧是核心支柱。

## 什么是虚拟 DOM

虚拟 DOM 是对真实 DOM 的轻量抽象，用 JavaScript 对象树来描述 UI 状态。每当状态更新时，React 会先生成新的虚拟 DOM，通过 diff 算法 找出与旧虚拟 DOM 的差异，再将必要的变更应用到真实 DOM，从而减少重排与重绘，提升性能。

React 的渲染过程分为两个阶段：

1. render 阶段：虚拟 DOM 转换为 Fiber，并给需要更新的节点打上标记（effectTag）。

   - 该阶段由 Scheduler 调度，可以被中断或恢复。

2. commit 阶段：根据 effectTag 更新真实 DOM，并执行副作用（effect）。

   - 该阶段不可中断，一旦开始必须完整执行，否则会造成 UI 不一致。

在这个过程中，核心机制就是 reconciliation（调和） —— 从虚拟 DOM 到 Fiber 的转换。它的目标是高效地找出需要更新的部分，流程如下：

1. 构建虚拟 DOM：JSX 编译生成虚拟 DOM 树，描述 UI 结构。

2. Diff 对比：比较新旧虚拟 DOM，确定哪些节点需要更新。

3. 生成 Fiber 树：为变更节点生成 Fiber，保存组件类型、状态和调度信息。

4. 拆分任务：更新操作被切分为工作单元（Work Unit），形成 effect list（副作用列表）。

5. 执行任务：Scheduler 按优先级调度这些工作单元，逐步更新 Fiber。

6. 更新 Fiber 树：完成的 Fiber 树作为最新 UI 的映射，进入 commit 阶段更新 DOM。

特别说明：

- 首次渲染：不需要 diff，虚拟 DOM 会直接生成 Fiber 树。

- 后续更新：新虚拟 DOM 与旧 Fiber 树比较：

  - 可复用节点 → 打更新标记

  - 无法复用的旧节点 → 打删除标记

  - 新增节点 → 打新增标记

这样，React 就能在保证正确性的同时，以最小代价完成 UI 更新。

![20250916100745](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250916100745.png)

## React 的 diff 算法实现原理

在 React 中始终维护着两棵 Fiber 树：一棵是当前屏幕上展示 UI 的 current 树，另一棵是在更新过程中逐步构建的 workInProgress 树。当发生更新时，React 会通过对比新旧节点，决定哪些节点可以复用，哪些需要新建，从而在尽量减少开销的前提下完成界面更新。

### reconcileChildren

`reconcileChildren` 是 DOM diff 的入口函数，源码逻辑并不复杂，主要分为两种情况：

1. 首次渲染：当前没有 `current`，直接调用 `mountChildFibers`，把新的 Fiber 节点挂载到树上。

2. 更新阶段：存在 `current`，调用 `reconcileChildFibers`，基于旧 Fiber 与新的子节点进行 diff。

进一步看，`mountChildFibers` 和 `reconcileChildFibers` 实际上都来自 `ChildReconciler`，只是传参不同：

```js
export const reconcileChildFibers = ChildReconciler(true); // 需要收集副作用
export const mountChildFibers = ChildReconciler(false); // 不追踪副作用
```

也就是说，无论是首次挂载还是更新 diff，本质上都由 `ChildReconciler` 封装处理。区别仅在于：

- 首次挂载：无需收集副作用（直接创建 Fiber 树）；

- 更新过程：需要追踪副作用（标记新增、删除、移动等操作）。

![20250917075244](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917075244.png)

#### ChildReconciler

`ChildReconciler` 是一个工厂函数，根据传入的 `shouldTrackSideEffects` 参数，生成不同版本的 reconcileChildFibers。

这些函数的核心职责是比较 current 树（当前 UI）和 workInProgress 树（更新后的 UI），并决定哪些 Fiber 节点需要复用、删除或新增。

- `shouldTrackSideEffects` 是一个布尔值：

  - 初次渲染 → 不跟踪副作用，因为不涉及 DOM 差异；

  - 更新阶段 → 需要跟踪副作用（插入、移动、删除），以最小化 DOM 操作。

在函数内部，定义了大量辅助方法，覆盖了不同类型节点的处理逻辑：

- 删除相关

  - `deleteChild`：标记待删除的 Fiber 节点。

  - `deleteRemainingChildren`：一次性删除所有未被复用的旧子节点。

- 复用与创建

  - `mapRemainingChildren`：把未处理的旧子节点存入 Map，方便新节点快速查找复用。

  - `useFiber`：复用已有 Fiber，并更新其属性。

  - `createChild`：为新的 React 元素生成对应的 Fiber 节点。

- 定位与副作用标记：`placeChild` / `placeSingleChild`：决定节点在 Fiber 树中的位置，并根据是否插入/移动打上副作用标记。

- 节点类型更新：`updateTextNode` / `updateElement` / `updatePortal` / `updateFragment` 等：针对不同类型节点进行更新或新建。

- 批量或特殊情况

  - `updateSlot` / `updateFromMap`：在新子树中查找可复用的旧节点，否则新建。

  - `reconcileChildrenArray`、`reconcileChildrenIterator`、`reconcileSingleTextNode`、`reconcileSingleElement`、`reconcileSinglePortal`：分别处理数组、迭代器、单文本、单元素和 Portal 节点的协调逻辑。

总结来说：ChildReconciler 就是 React diff 的指挥官，根据不同的更新场景，调用相应的策略函数来决定 Fiber 的复用、创建或删除。

##### 删除单个节点 deleteChild

在 React 中，删除单个 Fiber 节点的过程会将该节点暂存到其父 Fiber 的 `deletions` 数组中，而不会立即移除。真正的删除动作会在 commit 阶段统一执行。源码如下：

```ts
/**
 * 将 returnFiber 的子节点标记为待删除，并存入 deletions 数组。
 * 注意：此时不会立即删除，真正的 DOM 移除发生在 commit 阶段。
 */
function deleteChild(returnFiber: Fiber, childToDelete: Fiber): void {
  if (!shouldTrackSideEffects) {
    // 初次渲染无需记录副作用，直接返回
    return;
  }
  const deletions = returnFiber.deletions;
  if (deletions === null) {
    // 第一次删除时，创建 deletions 数组并打上 ChildDeletion 标记
    returnFiber.deletions = [childToDelete];
    returnFiber.flags |= ChildDeletion;
  } else {
    // 已存在 deletions，直接追加
    deletions.push(childToDelete);
  }
}
```

我们可以通过一个简单的 demo 来验证这一过程：

```js
import React, { useState } from "react";

function ExampleComponent() {
  const [items, setItems] = useState(["Item 1", "Item 2", "Item 3"]);

  const deleteItem = (index) => {
    const newItems = items.filter((_, i) => i !== index);
    setItems(newItems);
  };

  return (
    <div>
      <ul>
        {items.map((item, index) => (
          <li key={index}>
            {item}
            <button onClick={() => deleteItem(index)}>Delete</button>
          </li>
        ))}
      </ul>
      <button onClick={() => setItems([...items, `Item ${items.length + 1}`])}>
        Add Item
      </button>
    </div>
  );
}

export default ExampleComponent;
```

![20240901004803](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240901004803.png)

当点击 Delete 按钮时，`childToDelete` 会被收集到父 Fiber 的 `deletions` 中。

真正的 DOM 节点移除会延后到 commit 阶段执行，这也是 React 将「协调（diff）」与「实际更新」分离的关键。

![20250917075940](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917075940.png)

##### 批量删除多个节点 deleteRemainingChildren

`deleteRemainingChildren` 用于在 协调阶段（reconciliation） 删除某个 Fiber 节点下的 所有子节点。它的核心逻辑是：

- 如果 不需要跟踪副作用（如初次渲染），函数直接返回，不做任何处理。

- 如果 需要跟踪副作用（更新阶段），则从传入的 `currentFirstChild` 开始，依次遍历兄弟节点，并调用 `deleteChild` 将它们逐个标记到父 Fiber 的 `deletions` 数组中。

源码如下：

```js
function deleteRemainingChildren(
  returnFiber: Fiber,
  currentFirstChild: Fiber | null
): null {
  if (!shouldTrackSideEffects) {
    // 初次渲染无需删除，直接返回
    return null;
  }

  // 从 currentFirstChild 开始，逐个标记所有子节点为待删除
  let childToDelete = currentFirstChild;
  while (childToDelete !== null) {
    deleteChild(returnFiber, childToDelete);
    childToDelete = childToDelete.sibling;
  }
  return null;
}
```

换句话说，`deleteRemainingChildren` 常用于 新子节点与旧子节点不匹配 的情况，此时 React 会选择整批清理掉旧的 Fiber 子树，在 commit 阶段统一删除对应的真实 DOM。

##### 复用 fiber 节点 useFiber

在 React 中，正常情况下 current 树 和 workInProgress 树 是一一对应的。但当发生更新时，两棵树会出现差异。此时，如果需要为某个元素生成 Fiber 节点，就会有两种情况：

1. 新增节点：如果 `current` 不存在，或 `current.alternate` 为 `null`，说明这是新元素，需要创建新的 Fiber 节点。

2. 复用节点：如果 `current.alternate` 存在，则可以复用已有的 Fiber 节点。

复用的核心逻辑在 `useFiber` 中，它会调用 createWorkInProgress 来生成新的 Fiber 节点。

```js
export function createWorkInProgress(current: Fiber, pendingProps: any): Fiber {
  let workInProgress = current.alternate;
  if (workInProgress === null) {
    // 第一次渲染时，基于 current 创建一个新的 Fiber
    workInProgress = createFiber(
      current.tag,
      pendingProps,
      current.key,
      current.mode
    );
    workInProgress.elementType = current.elementType;
    workInProgress.type = current.type;
    workInProgress.stateNode = current.stateNode;

    // 通过 alternate 建立 current ↔ workInProgress 的双向连接
    workInProgress.alternate = current;
    current.alternate = workInProgress;
  } else {
    // 更新阶段，直接复用已存在的 workInProgress
    workInProgress.pendingProps = pendingProps;
    workInProgress.type = current.type;

    // 清空副作用标记和子树相关信息
    workInProgress.flags = NoFlags;
    workInProgress.subtreeFlags = NoFlags;
    workInProgress.deletions = null;

    if (enableProfilerTimer) {
      workInProgress.actualDuration = 0;
      workInProgress.actualStartTime = -1;
    }
  }

  // 同步部分属性
  workInProgress.flags = current.flags & StaticMask;
  workInProgress.childLanes = current.childLanes;
  workInProgress.lanes = current.lanes;

  workInProgress.child = current.child;
  workInProgress.memoizedProps = current.memoizedProps;
  workInProgress.memoizedState = current.memoizedState;
  workInProgress.updateQueue = current.updateQueue;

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

  if (enableProfilerTimer) {
    workInProgress.selfBaseDuration = current.selfBaseDuration;
    workInProgress.treeBaseDuration = current.treeBaseDuration;
  }

  return workInProgress;
}
```

这个函数的执行逻辑可以总结为：

- 首次渲染 → 调用 `createFiber` 新建 Fiber，并建立 `current.alternate ↔ workInProgress` 的双向引用。
- 更新渲染 → 直接复用已有的 `workInProgress`，同时同步 `current` 的状态和属性，清理副作用。

这样就能保证每次渲染时，React 总是有一棵 current 树（已渲染 UI） 和一棵 workInProgress 树（正在构建的 UI），通过 `alternate` 属性相互指向。

![20240902083126](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240902083126.png)

它的流程图如下所示：

![20250917080450](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917080450.png)

##### createChild

`createChild` 是 React 内部的一个工具函数，用于在 协调（Reconciliation）阶段，把传入的 `newChild` 转换为对应的 Fiber 节点。它的目标是把虚拟 DOM（如文本、元素、数组、可迭代对象等）统一转成 Fiber，以便后续的 diff 和更新逻辑。

源码如下：

```js
function createChild(
  returnFiber: Fiber,
  newChild: any,
  lanes: Lanes
): Fiber | null {
  if (
    (typeof newChild === "string" && newChild !== "") ||
    typeof newChild === "number"
  ) {
    const created = createFiberFromText("" + newChild, returnFiber.mode, lanes);
    created.return = returnFiber;
    return created;
  }

  if (typeof newChild === "object" && newChild !== null) {
    switch (newChild.$$typeof) {
      case REACT_ELEMENT_TYPE: {
        const created = createFiberFromElement(
          newChild,
          returnFiber.mode,
          lanes
        );
        created.ref = coerceRef(returnFiber, null, newChild);
        created.return = returnFiber;
        return created;
      }
      case REACT_PORTAL_TYPE: {
        const created = createFiberFromPortal(
          newChild,
          returnFiber.mode,
          lanes
        );
        created.return = returnFiber;
        return created;
      }
      case REACT_LAZY_TYPE: {
        const payload = newChild._payload;
        const init = newChild._init;
        return createChild(returnFiber, init(payload), lanes);
      }
    }

    if (isArray(newChild) || getIteratorFn(newChild)) {
      const created = createFiberFromFragment(
        newChild,
        returnFiber.mode,
        lanes,
        null
      );
      created.return = returnFiber;
      return created;
    }

    throwOnInvalidObjectType(returnFiber, newChild);
  }

  return null;
}
```

它的主要逻辑可以总结为：

1. 文本节点：如果 `newChild` 是字符串或数字 → 调用 `createFiberFromText` 创建文本类型的 Fiber。

2. 对象类型（React 元素或特殊类型）

   - `REACT_ELEMENT_TYPE` → 调用 `createFiberFromElement` 创建普通元素 Fiber，并处理 `ref`。

   - `REACT_PORTAL_TYPE` → 调用 `createFiberFromPortal` 创建 Portal 对应的 Fiber。

   - `REACT_LAZY_TYPE` → 懒加载组件，通过执行 `_init(payload)` 解包，再递归调用 `createChild`。

3. 数组或迭代器：调用 `createFiberFromFragment`，把它们包裹成 Fragment 类型的 Fiber 节点。

4. 非法对象：调用 `throwOnInvalidObjectType` 抛出错误。

`createChild` 是 虚拟 DOM → Fiber 的桥梁，它根据不同的节点类型选择合适的工厂函数生成 Fiber，并将其与父 Fiber (`returnFiber`) 连接起来。这一步奠定了 React 协调阶段后续 diff 的基础。

##### updateSlot

在 React 的协调阶段，`updateSlot` 和 `createChild` 的作用很相似，区别主要在于 是否尝试复用已有 Fiber 节点。

- `createChild`：专门用于为新增的子元素创建新的 Fiber 节点，当某个元素在旧 Fiber 树中不存在时调用。

- `updateSlot`：在旧 Fiber 节点存在时使用，它会检查新旧节点是否匹配（主要比较 key 和类型）。

  - 如果能复用 → 直接更新旧 Fiber 节点；

  - 如果不能复用 → 返回 `null`，由后续逻辑决定是否创建新节点。

举个例子， 在一个有 `key` 的列表中，如果新增了一个项目，React 会调用 `createChild` 为它生成新的 Fiber 节点；

对于列表中那些未变化的项目，React 会调用 `updateSlot` 来尝试复用旧的 Fiber 节点，只在 key 或类型不匹配时放弃复用。

源码如下：

```js
function updateSlot(
  returnFiber: Fiber,
  oldFiber: Fiber | null,
  newChild: any,
  lanes: Lanes
): Fiber | null {
  // 如果 key 不同，直接返回 null
  const key = oldFiber !== null ? oldFiber.key : null;

  // 文本节点
  if (
    (typeof newChild === "string" && newChild !== "") ||
    typeof newChild === "number"
  ) {
    if (key !== null) return null;
    return updateTextNode(returnFiber, oldFiber, "" + newChild, lanes);
  }

  // 对象类型
  if (typeof newChild === "object" && newChild !== null) {
    switch (newChild.$$typeof) {
      case REACT_ELEMENT_TYPE:
        return newChild.key === key
          ? updateElement(returnFiber, oldFiber, newChild, lanes)
          : null;
      case REACT_PORTAL_TYPE:
        return newChild.key === key
          ? updatePortal(returnFiber, oldFiber, newChild, lanes)
          : null;
      case REACT_LAZY_TYPE:
        const payload = newChild._payload;
        const init = newChild._init;
        return updateSlot(returnFiber, oldFiber, init(payload), lanes);
    }

    // 数组或迭代器
    if (isArray(newChild) || getIteratorFn(newChild)) {
      if (key !== null) return null;
      return updateFragment(returnFiber, oldFiber, newChild, lanes, null);
    }

    // 非法对象类型
    throwOnInvalidObjectType(returnFiber, newChild);
  }

  return null;
}
```

总的来说：

- `createChild` → 新建 Fiber，处理新增节点。

- `updateSlot` → 尝试复用 Fiber，只有在 key 和类型匹配时才更新，否则返回 null。

##### 处理单个子元素：reconcileSingleElement

当 `element` 仅包含一个子元素时（比如普通的 React 函数组件、类组件或 HTML 标签等），React 会调用 `reconcileSingleElement` 来进行协调。

在更新过程中：

- 如果找到可复用的 Fiber 节点，会复用它，并将该节点的兄弟节点标记为删除，以便在 commit 阶段移除不再需要的 DOM 元素；

- 如果无法复用，则会删除旧节点，并创建新的 Fiber 节点替代。

复用的标准是：新旧节点的 key 和 type 都相同。只要任意一个不同，就无法复用。

源码如下：

```js
// 处理单个子元素的协调逻辑。
// 根据新的 React 元素（element）与现有 Fiber 节点（currentFirstChild）进行比较，
// 决定是更新复用旧 Fiber，还是创建新 Fiber。
function reconcileSingleElement(
  returnFiber: Fiber,
  currentFirstChild: Fiber | null,
  element: ReactElement,
  lanes: Lanes
): Fiber {
  const key = element.key;
  let child = currentFirstChild;
  while (child !== null) {
    if (child.key === key) {
      const elementType = element.type;
      if (elementType === REACT_FRAGMENT_TYPE) {
        if (child.tag === Fragment) {
          deleteRemainingChildren(returnFiber, child.sibling);
          const existing = useFiber(child, element.props.children);
          existing.return = returnFiber;
          return existing;
        }
      } else {
        if (
          child.elementType === elementType ||
          (__DEV__
            ? isCompatibleFamilyForHotReloading(child, element)
            : false) ||
          (typeof elementType === "object" &&
            elementType !== null &&
            elementType.$$typeof === REACT_LAZY_TYPE &&
            resolveLazy(elementType) === child.type)
        ) {
          deleteRemainingChildren(returnFiber, child.sibling);
          const existing = useFiber(child, element.props);
          existing.ref = coerceRef(returnFiber, child, element);
          existing.return = returnFiber;
          return existing;
        }
      }
      // key 相同但 type 不匹配，删除当前节点及其兄弟
      deleteRemainingChildren(returnFiber, child);
      break;
    } else {
      // key 不同，标记当前 child 为删除
      deleteChild(returnFiber, child);
    }
    child = child.sibling;
  }

  // 未找到可复用节点 → 创建新 Fiber
  if (element.type === REACT_FRAGMENT_TYPE) {
    const created = createFiberFromFragment(
      element.props.children,
      returnFiber.mode,
      lanes,
      element.key
    );
    created.return = returnFiber;
    return created;
  } else {
    const created = createFiberFromElement(element, returnFiber.mode, lanes);
    created.ref = coerceRef(returnFiber, currentFirstChild, element);
    created.return = returnFiber;
    return created;
  }
}
```

它的执行逻辑如下步骤：

1. 提取 key：从新元素中读取 key，并从 `currentFirstChild` 开始遍历。

2. 匹配节点：

   - 如果 `key` 相同 → 进一步判断 `type` 是否匹配：

     - Fragment 类型 → 调用 `useFiber` 复用，并删除兄弟节点。

     - 普通元素 / Lazy / 热更新兼容 → 调用 `useFiber` 复用，并删除兄弟节点。

     - 类型不匹配 → 删除当前节点及兄弟节点，跳出循环。

   - 如果 `key` 不同 → 标记当前节点为删除，继续下一个。

3. 复用成功 → 克隆旧 Fiber（`useFiber`），更新属性和 ref，返回复用节点。

4. 未找到复用节点 → 根据 `element.type` 创建新 Fiber（Fragment 或普通元素），设置父 Fiber，并返回。

这样，`reconcileSingleElement` 在保证 UI 一致性的同时，尽可能复用已有的 Fiber 节点，从而减少不必要的创建和 DOM 操作。

![20250917083926](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917083926.png)

##### 处理并列多个元素 reconcileChildrenArray

在处理单个节点时逻辑相对简单，但当涉及到 列表更新 时，情况就复杂得多，因为可能会发生：

1. 新增节点：新列表比旧列表更长，需要为新增元素创建 Fiber 节点；

2. 删除节点：新列表比旧列表更短，需要删除多余的 Fiber 节点；

3. 节点顺序变化：新旧节点顺序不一致时，必须考虑节点的移动，而不是简单对比。

几种典型情况：

- 节点不变

![20250917085322](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917085322.png)

- 新增节点

![20250917085343](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917085343.png)

- 删除节点

![20250917085405](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917085405.png)

- 节点移动

![20250917085430](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917085430.png)

在 Fiber 结构 中，兄弟节点是单向链表结构，没有双向指针。React 在对比 `Fiber 链表` 与 `newChildren 数组` 时，需要从头节点开始逐个比对：

1. 同索引比对：优先尝试复用相同位置的节点；

2. 新数组比旧链表长：剩余的新元素需要创建新的 Fiber 节点；

3. 旧链表比新数组长：多余的旧节点需要标记为删除；

4. 顺序不同：旧 Fiber 节点会被放入一个 `Map` 中，后续通过 key 查找以判断是否能复用。

`Fiber.index` 是由 JSX 数组下标决定的。如果 JSX 中某些位置的元素无法生成 Fiber 节点（例如 `null`），链表就会出现 索引缺口。

例如：

```jsx
const items = [
  <div key="0">Item 0</div>,
  null, // 无法生成 Fiber 节点
  <div key="2">Item 2</div>,
  <div key="3">Item 3</div>,
];
```

转换后的 Fiber 链表可能是：`0 -> 2 -> 3`，索引 `1` 缺失。

当遍历新的 JSX 数组时：

- `newIdx` 从 0 开始递增；

- `oldFiber` 移动到下一个节点时，可能出现 `oldFiber.index > newIdx` 的情况；

- 这意味着新旧结构无法直接对齐。

在这种情况下，React 会将 `oldFiber` 置为 `null`，并通过 `updateSlot()` 为当前 `newIdx` 创建一个新的 Fiber 节点。等到后续 `newIdx` 和 `oldFiber.index` 再次相等时，才能继续走复用逻辑。

下面的代码展示了这种场景：

```jsx
import React, { useState } from "react";

export default function App() {
  const [items, setItems] = useState([
    <div key="0">Item 0</div>,
    null, // 无法生成 Fiber 节点
    <div key="2">Item 2</div>,
    <div key="3">Item 3</div>,
  ]);

  const updateItems = () => {
    setItems([
      <div key="0">Item 0</div>,
      <div key="1">New Item 1</div>, // 新增节点 -> oldFiber.index > newIdx
      <div key="2">Item 2</div>,
      <div key="3">Item 3</div>,
    ]);
  };

  return (
    <div>
      <ul>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
      <button onClick={updateItems}>Update Items</button>
    </div>
  );
}
```

在这里：

- 初始渲染时，`null` 元素跳过，Fiber 链表为 `0 -> 2 -> 3`；

- 更新时，`newIdx = 1` 对应 `New Item 1`，而 `oldFiber.index = 2`；

- 由于 `oldFiber.index > newIdx`，React 无法复用旧节点，于是调用 `updateSlot` 新建 Fiber 节点；

- 后续当 `newIdx = 2` 时，`oldFiber.index = 2`，两者重新对齐，可以复用。

React 在列表协调时，会通过 索引、key 和类型 来决定复用、删除还是新建 Fiber。
而 `oldFiber.index > newIdx` 这个场景，是 React 在处理 JSX 中空位或无效节点 时，为了保持 Fiber 树与新数组对齐而设计的补偿机制。

###### 相同索引位置对比

同一位置（索引相同）的节点往往更有机会保持不变或被复用。但这并不是绝对的，在实际开发中各种情况都有可能出现。为了便于理解，我们先按照最简单的情形来处理。

```js
let resultingFirstChild: Fiber | null = null; // 用来存储新的Fiber树的第一个子节点。
let previousNewFiber: Fiber | null = null; // 用于追踪上一个处理过的新Fiber节点。

let oldFiber = currentFirstChild; // oldFiber 指向当前的第一个旧Fiber节点。

// lastPlacedIndex 和 newIdx 分别用来追踪上一个放置的位置和新子节点的索引。
let lastPlacedIndex = 0;
let newIdx = 0;
let nextOldFiber = null;
for (; oldFiber !== null && newIdx < newChildren.length; newIdx++) {
  if (oldFiber.index > newIdx) {
    nextOldFiber = oldFiber;
    oldFiber = null;
  } else {
    nextOldFiber = oldFiber.sibling;
  }
  // 对于数组中的每一个子组件，使用 updateSlot 函数尝试复用旧的Fiber节点，
  // 如果无法复用，则创建新的Fiber节点。
  const newFiber = updateSlot(
    returnFiber,
    oldFiber,
    newChildren[newIdx],
    lanes
  );
  if (newFiber === null) {
    if (oldFiber === null) {
      oldFiber = nextOldFiber;
    }
    break;
  }
  if (shouldTrackSideEffects) {
    if (oldFiber && newFiber.alternate === null) {
      deleteChild(returnFiber, oldFiber);
    }
  }
  lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx);
  if (previousNewFiber === null) {
    resultingFirstChild = newFiber;
  } else {
    previousNewFiber.sibling = newFiber;
  }
  previousNewFiber = newFiber;
  oldFiber = nextOldFiber;
}
```

在上面的这段代码中，它主要经历了如下步骤：

1. 初始化变量：初始化变量，用于存储新构建的 Fiber 链表的头节点、最后一个处理的 Fiber 节点，以及当前的旧 Fiber 节点和遍历索引信息。这些变量帮助 React 构建新的 Fiber 链表并保持节点连接正确。

2. 遍历新旧节点：React 遍历 newChildren 数组和 oldFiber 链表，逐个对比节点，决定是否复用旧 Fiber，创建新 Fiber，或删除旧节点。

3. 处理索引不匹配：如果旧 Fiber 节点的索引大于当前新节点的索引，React 跳过该旧节点，直接为新节点创建新的 Fiber 节点。

4. 处理索引匹配：如果旧 Fiber 节点的索引与新节点匹配，React 尝试复用旧节点，并获取下一个兄弟节点，继续处理。

5. 复用或创建 Fiber 节点：React 调用 updateSlot 函数，若 key 和 type 匹配，复用旧节点，否则创建新的 Fiber 节点。

6. 删除旧节点：如果启用了副作用追踪且未复用旧节点，React 将该旧节点标记为删除，以确保更新时移除无效的 DOM 元素。

7. 处理节点位置：更新 lastPlacedIndex，判断新节点是否需要移动，还是可以复用其原位置。

8. 构建新链表：将新处理的 Fiber 节点添加到链表中，更新头节点或末尾节点的指针。

9. 继续处理下一个旧节点：更新 oldFiber 引用，指向下一个要处理的旧节点，继续循环。如果旧节点为空或创建新节点失败，跳过当前节点。

10. 退出循环后的处理：如果 newChildren 数组未遍历完，创建剩余的新节点并添加到链表中。如果 oldFiber 链表未遍历完，标记剩余的旧节点为删除。

这个流程的核心就是：先按索引顺序遍历新旧子节点，尽量在相同位置复用旧 Fiber，不行就创建新 Fiber。若旧节点未复用则标记删除，同时通过 `placeChild` 判断节点是否需要移动。遍历结束后，再处理剩余的新节点或删除多余的旧节点。整体上，这是构建新 Fiber 链表的第一阶段，重点解决“最长前缀对齐”的场景。

![20250917095629](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917095629.png)

我们来看一个具体的例子：

![20250917101836](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917101836.png)

在这一轮遍历中，新链表的顺序是 `A - B - D - C`。

1.  前缀对齐：节点 `A`、`B` 的 key 都没有变化，可以直接复用。

2.  遇到差异：当遍历到 `D` 时，发现它在旧链表中的位置本应是 `C`，也就是说 key 对不上，于是结束当前的顺序遍历。

3.  进入移动处理 ：

    - 在这个例子中，`A` 和 `B` 是内容更新的节点（直接复用）。

    - 而 `D` 和 `C` 相对于旧链表的位置发生了变化，因此会进入下一步，用专门的逻辑来处理节点的移动。

它的执行原理就是 React 会先顺序比对，直接复用前缀中 key 相同的节点；一旦遇到不匹配就停止顺序遍历，接着将剩余旧节点放入 `Map`，按 key 进行精确匹配，并结合索引判断节点是复用、移动还是删除。

###### 新节点遍历完毕

当顺序对齐循环结束且 `newIdx === newChildren.length` 时，说明新子节点已全部处理完。若此时 `oldFiber` 仍存在，就意味着旧链表中还有多余节点需要清理。

- 使用 `deleteRemainingChildren` 将这些未复用的旧 Fiber 标记为删除；

- 在 SSR Hydration 场景下，调用 `pushTreeFork` 记录分叉信息，以便后续正确复用；

- 最后返回构建好的 新链表头 `resultingFirstChild`，整个分支逻辑至此结束。

```js
if (newIdx === newChildren.length) {
  // 新子节点已处理完毕；若 oldFiber 仍存在，说明有多余旧节点需要删除。
  deleteRemainingChildren(returnFiber, oldFiber);

  // SSR Hydration 场景：记录分叉，辅助后续复用。
  if (getIsHydrating()) {
    const numberOfForks = newIdx;
    pushTreeFork(returnFiber, numberOfForks);
  }

  // 返回新链表头，结束该分支逻辑。
  return resultingFirstChild;
}
```

###### 旧 fiber 遍历完，但还有新元素

当顺序对齐结束后 `oldFiber === null`，说明旧链表的可复用节点已经用尽；如果此时 `newChildren` 仍有剩余，就代表这些剩余元素都是纯新增。

做法很简单：对剩余的每个 `newChild` 直接 `createChild` 生成 Fiber，调用 `placeChild` 决定其放置/移动位置，并把它们按顺序拼接到新链表上；最后返回新链表头指针。

```js
if (oldFiber === null) {
  // 旧链表已经用尽：剩余 newChildren 统一按“新增”处理
  for (; newIdx < newChildren.length; newIdx++) {
    const newFiber = createChild(returnFiber, newChildren[newIdx], lanes);
    if (newFiber === null) continue;

    // 计算放置位置（复用/插入/移动）
    lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx);

    // 连接到结果链表
    if (previousNewFiber === null) {
      resultingFirstChild = newFiber; // 记录头结点
    } else {
      previousNewFiber.sibling = newFiber;
    }
    previousNewFiber = newFiber;
  }

  // 返回新链表的头结点
  return resultingFirstChild;
}
```

到这里，“仅新增 / 仅删除 / 同位复用”这三类都搞定了。接下来就进入最麻烦、也最关键的一类：节点顺序变化（移动）。这时需要用 Map 建旧节点索引表，按 key 复用并据 索引 判定是否移动，才能高效完成对齐。

###### 节点位置发生了移动

当节点顺序发生变化时，虽然这些节点依旧存在于旧链表中，但顺序对比已无法准确定位它们。这种情况下，React 会将剩余的旧节点全部存放到一个 `Map` 中，后续就可以通过 key 或 index 快速查找对应的 Fiber 节点。

```js
const existingChildren = mapRemainingChildren(returnFiber, oldFiber);
```

在构建这个 `Map` 时，若旧 Fiber 节点有显式 `key`，则以该 `key` 作为索引；否则使用隐式的 `index`。

```js
function mapRemainingChildren(
  returnFiber: Fiber,
  currentFirstChild: Fiber
): Map<string | number, Fiber> {
  const existingChildren: Map<string | number, Fiber> = new Map();

  let existingChild = currentFirstChild;
  while (existingChild !== null) {
    if (existingChild.key !== null) {
      existingChildren.set(existingChild.key, existingChild);
    } else {
      existingChildren.set(existingChild.index, existingChild);
    }
    existingChild = existingChild.sibling;
  }
  return existingChildren;
}
```

有了 `Map` 之后，React 会继续遍历新数组 `newChildren`，并尝试为每个新节点在 `existingChildren` 中查找匹配的旧节点。如果找得到，就复用该旧 Fiber；找不到则新建 Fiber。

```js
for (; newIdx < newChildren.length; newIdx++) {
  const newFiber = updateFromMap(
    existingChildren,
    returnFiber,
    newIdx,
    newChildren[newIdx],
    lanes
  );
  if (newFiber !== null) {
    if (shouldTrackSideEffects) {
      if (newFiber.alternate !== null) {
        // 已复用的 fiber 不应再被标记删除，因此需要从 Map 中移除。
        existingChildren.delete(newFiber.key === null ? newIdx : newFiber.key);
      }
    }
    // 确定 fiber 的最终位置，并挂接到链表上
    lastPlacedIndex = placeChild(newFiber, lastPlacedIndex, newIdx);
    if (previousNewFiber === null) {
      resultingFirstChild = newFiber;
    } else {
      previousNewFiber.sibling = newFiber;
    }
    previousNewFiber = newFiber;
  }
}

// Map 中剩余未复用的旧节点全部标记为删除
if (shouldTrackSideEffects) {
  existingChildren.forEach((child) => deleteChild(returnFiber, child));
}
```

这段逻辑的作用是在 `reconcileChildrenArray` 阶段处理节点位置发生变化的情况：

1. 构建 Map：将剩余的旧 Fiber 节点存入 `Map`，以 key 或 index 为索引，方便后续快速查找。

2. 匹配复用：遍历 `newChildren`，通过 `updateFromMap` 在 `Map` 中查找对应的旧节点；若找到则复用并移出 `Map`，否则新建 Fiber。

3. 位置计算：所有新建或复用的 Fiber 都通过 `placeChild` 确定在新 Fiber 树中的位置，并挂接到链表中。

4. 清理多余：遍历结束后，`Map` 中仍存在的节点说明未被复用，会统一标记为删除，保证 DOM 更新的一致性。

简而言之：借助 Map 建立索引 → 精确匹配复用 → 计算新位置 → 清理未用节点，从而高效解决节点移动场景。

![20250918083934](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250918083934.png)

假设我们有如下代码：

```jsx
import React, { useState } from "react";

function App() {
  const [items, setItems] = useState(["A", "B", "C", "D", "E"]);

  const shuffleItems = () => {
    setItems(["A", "B", "D", "C"]);
  };

  return (
    <div>
      <ul>
        {items.map((item, index) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <button onClick={shuffleItems}>Shuffle Items</button>
    </div>
  );
}

export default App;
```

初始时：

![20250917101836](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250917101836.png)

在对比过程中：

- 前缀复用 ：节点 `A` 和 `B` 的 key 匹配，因此可以直接复用。

- 遇到差异 ：遍历到新节点 `D` 时，发现对应的旧节点是 `C`（key 不一致），顺序对比终止。

此时，React 会将剩余的旧节点统一存入 `Map`，方便后续查找：

```json
{
  "C": <Fiber Node for C>,
  "D": <Fiber Node for D>,
  "E": <Fiber Node for E>
}
```

在新节点数组继续遍历时：

- 新节点 `D` 可在 `Map` 中找到，复用旧 Fiber `D`；

- 接着新节点 `C` 也在 `Map` 中找到，复用旧 Fiber `C`；

- 遍历结束后，`Map` 中还剩余 `E`，说明它没有被复用。

最终，旧节点 `E` 会被标记为删除：

![20240902220931](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240902220931.png)

至此，`本次 DOM Diff` 完成：前缀节点复用、顺序打乱的节点通过 `Map` 匹配复用，剩余未匹配的节点则被删除。

![20250918084530](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250918084530.png)

## 总结

React 的 Diff 算法 可以分为两个关键阶段：

1.  逐一对比阶段（顺序对齐）
    React 会从头开始逐一对比新旧节点：如果 key 和 type 匹配，就复用旧节点并继续；一旦遇到不匹配的节点，立即结束顺序对比。

2.  基于 Map 的查找阶段（乱序处理）
    顺序对比终止后，React 会将剩余的旧节点放入一个 `Map`，然后遍历剩余的新节点：

- 若能在 `Map` 中找到对应的旧节点，则复用它；
- 若找不到，则创建新 Fiber；
- 遍历结束后，`Map` 中仍存在的旧节点会被统一标记为删除。

示例 ：

![20250918085337](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250918085337.png)

在第一阶段，`A`、`B` 匹配复用，遍历到 `C` 时发现不一致，结束顺序对比；

在第二阶段，React 将 `C - D - E - F` 放入 `Map`，接着复用新节点中的 `D - C - E`，最终 `F` 因未复用而被删除。

虚拟 DOM 的价值在于：开发者看起来像是“重新渲染整个界面”，但实际上 React 只是计算出 最小化的补丁集（patches） 来高效更新真实 DOM。

- 你只需要声明界面最终的状态，不必操心 DOM 的差异和更新过程。

- React 会自动决定哪些节点需要保留、移动、新建或删除。

- 这种方式虽然不是理想状态下的 _最优解_，但在 可维护性、性能和实现复杂度 之间达到了很好的平衡。

更重要的是，这种 Diff + Patch 的机制不仅适用于浏览器 DOM，也适用于跨端场景：

- 在 React Native 中，虚拟 DOM diff 最终转化为 原生控件的更新指令 ；

- 在 React Three Fiber 或 React VR 中，它可以驱动 3D 场景或 VR 元素 的渲染；

- 开发者仍然只需维护一致的声明式 UI，而 React 内部的 diff 逻辑会根据宿主环境，生成最合适的更新操作。

总的来说 React 的 Diff 算法 = 顺序对齐 + Map 查找 ，通过这种近似最优的策略，实现了声明式 UI 的简单性、运行时的高效性，以及对跨端渲染的良好适配。

![20250918085802](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250918085802.png)


## 学习导航

- 上一篇：[12. schedule调度——workLoop任务循环](12-schedule调度-workLoop任务循环.md)
- 下一篇：[14. fiber——探寻阶段（beginwork）](14-fiber-探寻阶段beginwork.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
