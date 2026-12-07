---
title: "useImperativeHandle 源码详解"
description: "React 源码系列第 22 篇：useImperativeHandle 源码详解。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/22. useImperativeHandle 源码详解.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# useImperativeHandle 源码详解

<MechanismDiagram id="react-commit-effect-phases" title="React提交：DOM、ref与不同Effect" />

**读图：** 左列给出本系列 React18 模型的 before-mutation、mutation、layout 与后续 passive 处理。Mutation 对可见宿主树应用变化，并处理对应清理；layout 阶段运行布局类 setup 与相关 ref 挂接。右侧强调 insertion effect 在变更相关处理中工作，不能依赖整个DOM或ref已经就绪；passive effect 可在不同调度条件下于绘制前执行，不能把本文中“绘制后”的简化描述当作保证。浏览器是否获得绘制机会由宿主和工作负载共同决定。

> **来源说明**：本页整理自用户提供的本地资料「22. useImperativeHandle 源码详解.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

useImperativeHandle 用于自定义暴露给父组件的 ref 句柄。它可以控制通过 ref 暴露的内容，而不是直接暴露整个 DOM 节点或组件实例。

在 React 18 及更早版本中必须与 forwardRef 配合使用，React 19 开始 ref 可以作为普通 prop 传递。

## forwardRef 源码解析

forwardRef 是 useImperativeHandle 的前置条件（React 18 及更早版本）。它创建一个特殊的组件类型，让 React 知道需要将 ref 作为第二个参数传递给渲染函数。

### forwardRef 的核心实现

forwardRef 的源码实现非常简洁，核心是创建一个包含特殊标记的对象：

```ts
export function forwardRef<Props, ElementType>(
  render: (props: Props, ref: React$Ref<ElementType>) => React$Node
) {
  const elementType = {
    $$typeof: REACT_FORWARD_REF_TYPE,
    render,
  };

  return elementType;
}
```

forwardRef 接收一个 render 函数，返回一个包含 `$$typeof: REACT_FORWARD_REF_TYPE` 标记的特殊对象。React 渲染时识别这个标记，将 ref 作为第二个参数传递给 render 函数。

### forwardRef 与 React 渲染流程

当 React 渲染一个通过 forwardRef 创建的组件时，会根据 `$$typeof` 识别出这是一个特殊的组件类型：

![20260115231333](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115231333.png)

React 渲染时检查组件的 `$$typeof`。如果是 `REACT_FORWARD_REF_TYPE`，识别为 ForwardRef 组件，从父组件获取 ref 并调用 render 函数传入。在 render 函数内部，如果使用了 useImperativeHandle 会创建自定义句柄并赋值给 ref，否则直接使用内部的 ref（通常转发给 DOM 元素）。

## forwardRef 与 useImperativeHandle 的配合

forwardRef 解决如何将 ref 传递给函数组件，useImperativeHandle 解决如何自定义 ref 暴露的内容。

父组件创建 ref 对象并传递给子组件，forwardRef 确保 ref 能够作为第二个参数传递给渲染函数。在渲染过程中 useImperativeHandle 创建 Effect 对象，在 Layout 阶段 React 执行副作用将自定义句柄赋值给 ref，父组件通过 ref.current 访问自定义句柄调用暴露的方法。

从 React 19 开始，ref 可以作为普通 prop 传递，不再强制要求 forwardRef。背后的原理保持不变，React 19 在内部仍然会识别并特殊处理 ref prop。需要兼容 React 18 的代码仍然需要使用 forwardRef。

## 源码实现

useImperativeHandle 的实现基于 useLayoutEffect，使用相同的 `mountEffectImpl` 和 `updateEffectImpl` 底层函数，但有自己的特殊处理逻辑。

### mountImperativeHandle

首次渲染时，mountImperativeHandle 会创建 Hook 对象并建立 Effect 链表：

```ts
function mountImperativeHandle<T>(
  ref: { current: T | null } | ((inst: T | null) => mixed) | null | void,
  create: () => T,
  deps: Array<mixed> | void | null
): void {
  // 自动将 ref 加入依赖数组
  const effectDeps =
    deps !== null && deps !== undefined ? deps.concat([ref]) : null;

  let fiberFlags = UpdateEffect;

  // 传入包装后的 imperativeHandleEffect
  return mountEffectImpl(
    fiberFlags,
    HookLayout,
    imperativeHandleEffect.bind(null, create, ref),
    effectDeps
  );
}
```

mount 阶段调用 `mountEffectImpl` 并传入 `HookLayout` 标记。关键的特殊处理：依赖项数组自动加上 ref 本身，create 函数被包装成 `imperativeHandleEffect.bind(null, create, ref)`，使用 `HookLayout` 标记确保在 Layout 阶段同步执行。

下面的流程图展示了 mount 阶段的完整执行流程：

![20260116000200](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116000200.png)

### updateImperativeHandle

组件更新时，updateImperativeHandle 会复用旧的 Hook 对象，并根据依赖项比较决定是否重新执行：

```ts
function updateImperativeHandle<T>(
  ref: { current: T | null } | ((inst: T | null) => mixed) | null | void,
  create: () => T,
  deps: Array<mixed> | void | null
): void {
  const effectDeps =
    deps !== null && deps !== undefined ? deps.concat([ref]) : null;

  return updateEffectImpl(
    UpdateEffect,
    HookLayout,
    imperativeHandleEffect.bind(null, create, ref),
    effectDeps
  );
}
```

update 阶段调用 `updateEffectImpl` 并传入 `HookLayout` 标记。通过 `updateWorkInProgressHook` 复用旧 Hook 对象，使用 `areHookInputsEqual` 比较新旧依赖项（包括 ref）。依赖相同创建不带 `HookHasEffect` 标记的 Effect（不执行），依赖不同创建带 `HookHasEffect` 标记的 Effect（执行）。

下面的流程图展示了 update 阶段的完整执行流程，重点在于依赖项比较和条件执行：

![20260116000226](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116000226.png)

### imperativeHandleEffect

imperativeHandleEffect 是 useImperativeHandle 的核心实现，负责创建句柄并赋值给 ref，同时处理两种不同类型的 ref：

```ts
function imperativeHandleEffect<T>(
  create: () => T,
  ref: { current: T | null } | ((inst: T | null) => mixed) | null | void
) {
  if (typeof ref === "function") {
    // 处理回调 ref
    const refCallback = ref;
    const inst = create();
    refCallback(inst);
    return () => {
      refCallback(null);
    };
  } else if (ref !== null && ref !== undefined) {
    // 处理对象 ref
    const refObject = ref;
    const inst = create();
    refObject.current = inst;
    return () => {
      refObject.current = null;
    };
  }
}
```

核心实现函数负责创建句柄并赋值给 ref。对于回调 ref，执行 create 函数创建句柄并调用回调传入句柄，返回清理函数在下次更新或卸载时调用回调传入 null。对于对象 ref，执行 create 函数创建句柄并赋值给 ref.current，返回清理函数在下次更新或卸载时将 ref.current 设为 null。这个设计确保了 ref 的生命周期管理正确。

## 执行时机

useImperativeHandle 使用 `HookLayout` 标记，执行时机与 useLayoutEffect 完全相同，都在 commit 阶段的 Layout 子阶段同步执行。

下图展示了 useImperativeHandle 在 React 渲染流程中的执行时机：

![20260115231428](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115231428.png)

Render 阶段创建 Effect 对象并标记为 HookLayout，Mutation 阶段执行清理函数将 ref 设为 null，Layout 阶段执行 create 函数创建句柄并赋值给 ref。整个过程是同步的，确保父组件在 Layout 阶段结束后就能访问到 ref 的值。

## 与 useLayoutEffect 的关系

从源码可以看出，useImperativeHandle 本质上是一个特殊的 useLayoutEffect，它包装了创建和清理 ref 的逻辑。

两者都使用 `HookLayout` 标记在 Layout 阶段同步执行，都基于 `mountEffectImpl` 和 `updateEffectImpl` 实现，都支持依赖项比较只有依赖变化时才重新执行。

关键区别在于 useImperativeHandle 自动将 ref 加入依赖数组，create 函数被包装成 `imperativeHandleEffect` 专门处理 ref 的赋值和清理。功能上 useLayoutEffect 可以实现相同的效果，但 useImperativeHandle 让这个常见模式更加简洁和语义化，避免开发者重复编写 ref 赋值和清理的样板代码。

## 依赖项的特殊处理

useImperativeHandle 在处理依赖项时有一个特殊的自动添加逻辑：

```ts
const effectDeps =
  deps !== null && deps !== undefined ? deps.concat([ref]) : null;
```

即使开发者没有在依赖数组中包含 ref，React 也会自动添加。这确保 ref 变化时重新创建句柄。父组件可能传入不同的 ref 对象，需要重新执行 create 函数并赋值给新的 ref。ref 是 useImperativeHandle 的核心参数，它的变化应该触发重新执行，自动加入依赖数组让这个行为更加直观。

源码中有一个 TODO 注释表示 React 团队在考虑是否应该在提供了依赖项时跳过 ref 的比较。目前的实现是无论是否提供依赖项，ref 都会被加入比较。

## ref 的两种类型

### 对象 ref

对象 ref 是通过 `useRef` 或 `createRef` 创建的，包含一个 `current` 属性。imperativeHandleEffect 对它的处理如下：

```ts
// imperativeHandleEffect 处理对象 ref
if (ref !== null && ref !== undefined) {
  const refObject = ref;
  const inst = create();
  refObject.current = inst;
  return () => {
    refObject.current = null;
  };
}
```

执行 create 函数创建句柄，将句柄赋值给 `refObject.current`，返回清理函数在下次更新或卸载时将 `refObject.current` 设为 null。

### 回调 ref

回调 ref 是一个函数，React 会在 ref 附加或分离时调用这个函数。imperativeHandleEffect 对它的处理如下：

```ts
// imperativeHandleEffect 处理回调 ref
if (typeof ref === "function") {
  const refCallback = ref;
  const inst = create();
  refCallback(inst);
  return () => {
    refCallback(null);
  };
}
```

执行 create 函数创建句柄，调用回调 ref 并传入句柄，返回清理函数在下次更新或卸载时调用回调 ref 并传入 null。

## 完整流程

### forwardRef 传递 ref

第一个阶段是 forwardRef 如何将 ref 从父组件传递到子组件，下图展示了这个过程：

![20260115231511](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115231511.png)

父组件创建 ref 对象并作为 prop 传递。React 渲染时检查子组件的 `$$typeof`，如果是 `REACT_FORWARD_REF_TYPE` 识别为 ForwardRef 组件，否则 ref 会丢失（React 18 及更早版本）。对于 ForwardRef 组件，React 提取 ref 并调用 render 函数将 props 和 ref 作为两个参数传入，子组件可以接收 ref 并在内部使用。

### Render 阶段

第二个阶段是 Render 阶段，useImperativeHandle 在这个阶段创建 Effect 对象，下图展示了详细流程：

![20260115231540](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115231540.png)

子组件渲染时调用 useImperativeHandle，检查是否提供了依赖项。提供了依赖项自动将 ref 加入依赖数组确保 ref 变化时重新执行，未提供依赖项 effectDeps 为 null 每次渲染都会重新执行。创建 Effect 对象时将用户的 create 函数包装成 `imperativeHandleEffect.bind(null, create, ref)` 固定 create 和 ref 参数。最后将 Effect 对象保存到 Hook 链表中等待 Commit 阶段执行。

### Commit 阶段

第三个阶段是 Commit 阶段，这是最关键的阶段，包含 Mutation 和 Layout 两个子阶段。下面的流程图展示了完整的执行过程：

![20260116000501](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116000501.png)

Mutation 阶段如果有旧句柄执行清理函数将 ref 设为 null，清理函数根据 ref 的类型执行不同操作。然后切换 Fiber 树将 workInProgress 树切换为 current 树。

Layout 阶段执行 imperativeHandleEffect 函数，调用用户提供的 create 函数创建自定义句柄对象，根据 ref 的类型将自定义句柄赋值给 ref。返回清理函数并保存到 Effect 对象中供下次更新或卸载时使用。父组件可以通过 ref.current 访问自定义句柄调用暴露的方法。

## 总结

useImperativeHandle 用于自定义 ref 句柄，允许子组件控制通过 ref 暴露给父组件的内容。React 18 及更早版本必须与 forwardRef 配合使用，React 19 开始 ref 可以作为普通 prop 传递。

源码实现基于 useLayoutEffect，使用 `HookLayout` 标记在 Layout 阶段同步执行。mount 和 update 阶段都调用 `mountEffectImpl` 和 `updateEffectImpl`，传入包装后的 `imperativeHandleEffect` 函数。核心函数处理两种 ref 类型，对象 ref 直接赋值 current 属性，回调 ref 调用函数并传入句柄，返回清理函数在下次更新或卸载时将 ref 设为 null。

执行时机与 useLayoutEffect 完全相同，Mutation 阶段执行清理，Layout 阶段执行创建，整个过程同步且会阻塞浏览器渲染。依赖项会自动加上 ref 本身确保 ref 变化时重新执行。支持对象 ref 和回调 ref 两种类型，通过 typeof 判断并执行不同的赋值逻辑。


## 学习导航

- 上一篇：[21. useInsertionEffect 源码详解](21-useInsertionEffect-源码详解.md)
- 下一篇：[23. useTransition 源码详解](23-useTransition-源码详解.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
