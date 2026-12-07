---
title: "为什么 hooks 不能写在 if 判断里面"
description: "React 源码系列第 26 篇：为什么 hooks 不能写在 if 判断里面。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/26. 为什么 hooks 不能写在 if 判断里面.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# 为什么 hooks 不能写在 if 判断里面

<MechanismDiagram id="react-hook-slots-state-queue" title="Hook：稳定调用槽位与状态更新队列" />

**读图：** 左列表示挂载时按调用次序建立 Hook 记录，更新时按相同次序复用；若条件分支跳过一个普通 Hook，后面的调用会对不上原来的记录。右列以状态 Hook 为例，dispatch 把更新加入对应队列并请求调度，下次渲染按选定优先级计算新状态。这里并非每种 Hook 都有相同的状态队列；ref保存对象、effect保存副作用描述，必须区分其负载。当前正在执行的函数仍读取本轮快照。

> **来源说明**：本页整理自用户提供的本地资料「26. 为什么 hooks 不能写在 if 判断里面.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

React Hooks 有一条铁律：必须在组件的顶层调用，不能在条件语句、循环或嵌套函数中使用。这个限制并非 React 团队的任意规定，而是源于 Hooks 底层实现机制的必然要求。要理解这一点，我们需要深入了解 Hooks 的存储结构和执行流程。

## Hooks 的存储结构

在函数组件中，所有的 Hooks 都存储在 Fiber 节点的 `memoizedState` 属性上，这是一个单向链表结构。每次调用 Hook 函数时，React 会创建或复用一个 Hook 对象，并通过 `next` 指针将这些 Hook 对象串联起来。

```ts
// Hook 对象的数据结构
export type Hook = {
  memoizedState: any; // 存储的状态或 effect 对象
  baseState: any; // 基础状态
  baseQueue: Update<any, any> | null; // 基础更新队列
  queue: any; // 更新队列
  next: Hook | null; // 指向下一个 Hook
};
```

关键点在于：React 依赖 Hook 的调用顺序来维护这个链表。在首次渲染（mount）时，React 按照 Hooks 的调用顺序依次创建 Hook 对象并加入链表。在后续更新（update）时，React 按照相同的顺序遍历这个链表，将新的 Hook 调用与旧的 Hook 对象一一对应。

## 首次渲染：按顺序创建链表

在组件首次渲染时，`mountWorkInProgressHook` 函数负责创建新的 Hook 对象：

```ts
function mountWorkInProgressHook(): Hook {
  const hook: Hook = {
    memoizedState: null,
    baseState: null,
    baseQueue: null,
    queue: null,
    next: null,
  };

  if (workInProgressHook === null) {
    // 第一个 Hook，设置为链表头
    currentlyRenderingFiber.memoizedState = workInProgressHook = hook;
  } else {
    // 后续 Hook，追加到链表尾部
    workInProgressHook = workInProgressHook.next = hook;
  }

  return workInProgressHook;
}
```

假设我们有这样的代码：

```jsx
function App() {
  const [name, setName] = useState("张三"); // Hook 1
  const [age, setAge] = useState(25); // Hook 2
  const [city, setCity] = useState("北京"); // Hook 3

  return (
    <div>
      {name} - {age} - {city}
    </div>
  );
}
```

首次渲染时，React 会按照调用顺序创建三个 Hook 对象，形成如下链表：

![20260115224646](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115224646.png)

这个链表的结构是固定的：`fiber.memoizedState` 指向第一个 Hook，每个 Hook 通过 `next` 指针指向下一个，最后一个 Hook 的 `next` 为 `null`。此时 React 建立了一个重要的映射关系：第 1 个 Hook 对应 `name` 状态，第 2 个 Hook 对应 `age` 状态，第 3 个 Hook 对应 `city` 状态。

## 更新渲染：按相同顺序复用链表

在组件更新时，`updateWorkInProgressHook` 函数会按照相同的顺序遍历旧的 Hook 链表：

```ts
function updateWorkInProgressHook(): Hook {
  let nextCurrentHook: null | Hook;

  if (currentHook === null) {
    // 第一个 Hook，从旧 Fiber 获取链表头
    const current = currentlyRenderingFiber.alternate;
    if (current !== null) {
      nextCurrentHook = current.memoizedState;
    } else {
      nextCurrentHook = null;
    }
  } else {
    // 后续 Hook，从链表中获取下一个
    nextCurrentHook = currentHook.next;
  }

  // 浅拷贝旧 Hook 创建新 Hook
  const newHook: Hook = {
    memoizedState: nextCurrentHook.memoizedState,
    baseState: nextCurrentHook.baseState,
    baseQueue: nextCurrentHook.baseQueue,
    queue: nextCurrentHook.queue,
    next: null,
  };

  // 添加到新的 Hook 链表
  if (workInProgressHook === null) {
    currentlyRenderingFiber.memoizedState = workInProgressHook = newHook;
  } else {
    workInProgressHook = workInProgressHook.next = newHook;
  }

  currentHook = nextCurrentHook;
  return workInProgressHook;
}
```

关键在于，React 通过 `currentHook` 指针顺序遍历旧链表，每次调用 Hook 时都会移动到下一个节点。这意味着：第 1 次调用 Hook 会获取链表的第 1 个节点，第 2 次调用会获取第 2 个节点，第 3 次调用会获取第 3 个节点。React 假设每次渲染时 Hooks 的调用顺序完全一致。

## 条件语句导致的错位问题

现在我们来看如果在 if 判断中使用 Hooks 会发生什么：

```jsx
function App() {
  const [name, setName] = useState("张三");

  if (name !== "李四") {
    const [age, setAge] = useState(25); // 条件性调用
  }

  const [city, setCity] = useState("北京");

  return (
    <div>
      {name} - {city}
    </div>
  );
}
```

首次渲染时，`name` 是 `'张三'`，条件为 `true`，三个 useState 都被调用，形成三个节点的链表：

```
Hook 1 (name) -> Hook 2 (age) -> Hook 3 (city) -> null
```

当我们调用 `setName('李四')` 触发更新时，`name` 变为 `'李四'`，条件变为 `false`，中间的 `useState(25)` 不会被调用。此时 Hooks 的调用顺序变成：

```jsx
useState("张三"); // 第 1 次调用
useState("北京"); // 第 2 次调用
```

但 React 仍然会按照旧链表的顺序进行匹配：

![20260115224753](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260115224753.png)

从图中可以清楚地看到错位的严重性：

1. 第 1 次调用 `useState('张三')`，React 从链表中取出 Hook 1，这是正确的，`name` 状态正常工作。

2. 第 2 次调用 `useState('北京')`，React 从链表中取出 Hook 2（原本是 `age` 的状态），但现在被用作 `city` 的状态。这导致 `city` 的值变成了 `25`，而不是期望的 `'北京'`。

3. 链表中的 Hook 3（原本是 `city` 的状态）没有被访问到，造成状态丢失。

这种错位会导致严重的 bug：状态值错乱、类型不匹配、依赖项比较失效等。更危险的是，这类错误通常不会立即崩溃，而是产生难以调试的异常行为。

## React 的保护机制

为了防止这种错误，React 在开发环境下会进行检测。当检测到 Hooks 调用数量不一致时，会抛出错误并给出明确提示：

```
React Hook "useState" is called conditionally. React Hooks must be called
in the exact same order in every component render.
```

这个检测机制通过比较两次渲染的 Hook 数量实现。如果 `currentHook` 在遍历完新的 Hook 调用后不为 `null`，说明旧链表还有剩余节点；如果新的 Hook 调用还在继续但 `currentHook` 已经为 `null`，说明新调用比旧链表多。这两种情况都会触发错误。

## 正确的写法

如果需要条件性地执行副作用或计算，应该把条件判断放在 Hook 内部：

```jsx
function App() {
  const [name, setName] = useState("张三");
  const [age, setAge] = useState(25); // 始终调用
  const [city, setCity] = useState("北京");

  useEffect(() => {
    if (name !== "李四") {
      // 条件逻辑放在 effect 内部
      console.log("年龄:", age);
    }
  }, [name, age]);

  return (
    <div>
      {name} - {age} - {city}
    </div>
  );
}
```

这样写确保了 Hooks 的调用顺序始终一致，只是在执行逻辑时根据条件判断是否执行某些操作。Hook 对象本身在每次渲染时都会被创建或复用，但具体的执行逻辑可以是条件性的。

## 为什么不能自动处理

有人可能会问：React 为什么不通过其他方式（比如给每个 Hook 分配唯一 ID）来解决这个问题？

这是因为链表方案是性能和复杂度的最佳平衡。如果使用 ID 或 key 来标识每个 Hook，需要额外的数据结构（如 Map）来维护映射关系，增加了内存开销和查找时间。而且，开发者需要手动为每个 Hook 指定 key，这违背了 Hooks 设计的简洁性原则。

更重要的是，要求 Hooks 在顶层调用本身就是一种最佳实践。它让组件的数据流更清晰，状态结构更稳定，副作用更可预测。从这个角度看，这个限制不仅是技术实现的要求，也是代码质量的保障。

## 总结

Hooks 不能写在 if 判断里面的根本原因是：React 使用单向链表按照调用顺序存储 Hooks，更新时按相同顺序遍历链表复用 Hook 对象。条件语句会改变 Hooks 的调用顺序和数量，导致 Hook 链表错位，新的 Hook 调用会匹配到错误的旧 Hook 对象，造成状态混乱。

通过理解这个底层机制，我们不仅知道了规则是什么，更明白了规则背后的原因。这让我们在使用 Hooks 时能够更加得心应手，也能更好地理解 React 的设计哲学。


## 学习导航

- 上一篇：[25. context 源码详解](25-context-源码详解.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
