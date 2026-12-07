---
title: "context 源码详解"
description: "React 源码系列第 25 篇：context 源码详解。保留来源正文，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码/25. context 源码详解.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# context 源码详解

<MechanismDiagram id="react-context-provider-dependencies" title="Context：最近Provider与消费者依赖" />

**读图：** 左列表示渲染遍历进入与离开 Provider 时维护当前作用域，内层 Provider 为其后代覆盖同一个 Context 的值。右列表示消费者读取最近值并记录依赖，Provider 值按 Object.is 比较发生变化时，React 使相关消费工作重新参与渲染。memo不会阻止组件读取的Context更新，但这也不等于Provider下所有无关组件必然执行同样的工作。高频状态应拆范围并保持适当值身份，不能靠空依赖掩盖真正变化。

> **来源说明**：本页整理自用户提供的本地资料「25. context 源码详解.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

在 React 中，`Context` 是一种用于在组件之间共享数据的机制，无需通过逐层传递 `props` 来传递数据。它可以被看作是 React 组件树中的一个全局状态容器，使得某些数据能够跨越组件层级传递，从而简化了组件之间数据传递的复杂性。

`Context` 通常由两个主要部分组成：`Provider` 和 `Consumer`：

- `Provider`：负责将数据提供给子组件。它包裹在需要访问这些共享数据的组件外部，并通过 `value` 属性将数据传递给子组件。

- `Consumer`：允许子组件订阅 `Context` 中的数据。通过在组件内部渲染一个函数，可以访问 `Provider` 提供的数据。

了解了关于 `Context` 的基本信息之后，废话少说，直接上号。

## 创建 Context

创建一个 `Context` 需要通过 `React.createContext` 这个 API 来创建 `context` 对象。在 React 源码中有如下代码所示：

![20251224120612](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120612.png)

在这个函数中，首先创建一个 `context` 对象，并将初始值传递给 `_currentValue` 和 `_currentValue2`。保存两个值是为了支持多个渲染器并发渲染，例如 React Native 和 React DOM 可能在同一个应用中并行工作。

`_threadCount` 用于跟踪在单个渲染器内当前支持多少个并发渲染器，例如用于并行服务器渲染。

例如，在项目中我们创建了如下 `Context`：

```jsx
import { createContext } from "react";

const Context = createContext("岂曰无衣");

export default Context;
```

这时候，我们通过 `debugger` 可以查看出有如下结构所示：

![20251224120623](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120623.png)

从源码中我们可以看到，`createContext` 返回的对象结构非常关键。它包含了 `Provider` 和 `Consumer` 两个属性，这两个属性本质上都是 React 元素类型的标识。在 React 内部，会根据这些类型标识来创建对应的 Fiber 节点。

### Context 对象的内部结构

让我们更深入地了解 `Context` 对象的内部结构：

```typescript
interface ReactContext<T> {
  $$typeof: Symbol | number;
  Consumer: ReactContext<T>;
  Provider: ReactProviderType<T>;
  _currentValue: T;
  _currentValue2: T;
  _threadCount: number;
  displayName?: string;
}
```

这里有几个关键字段：

- `$$typeof`：用于标识这是一个 `Context` 对象，防止 XSS 攻击
- `Consumer`：指向自身，这是一个巧妙的设计，使得 `Context.Consumer` 可以直接使用
- `Provider`：一个特殊的 React 元素类型
- `_currentValue` 和 `_currentValue2`：存储当前的上下文值，支持并发渲染
- `displayName`：用于 React DevTools 显示

## Provider 提供者

`Context` 中的 `Provider` 本质上是一个 React 组件，它的作用是提供一个特定的数据源，以便被子组件订阅并访问。`Provider` 组件在 React 的组件树中包裹着那些需要访问共享数据的子组件。

从 JSX 到 Fiber 的转换关系如下：

![20251224134349](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224134349.png)

在 Fiber 树渲染阶段，也就是调和阶段，会调用 `beginWork` 函数：

```ts
function beginWork(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes
): Fiber | null {
  // 清空过期时间
  workInProgress.lanes = NoLanes;
  switch (workInProgress.tag) {
    case ContextProvider:
      return updateContextProvider(current, workInProgress, renderLanes);
    case ContextConsumer:
      return updateContextConsumer(current, workInProgress, renderLanes);
  }
}
```

如果 `workInProgress.tag` 是 `ContextProvider` 类型的话，会调用 `updateContextProvider` 函数进行相应的处理。

首先我们来看看此时 Fiber 树的结构：

![20251224120637](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120637.png)

`workInProgress` 是正在进行中的工作单元，表示正在进行更新的组件实例。而 `workInProgress.pendingProps` 则是这个正在进行的工作单元所持有的最新的 `props`，也就是即将应用到组件上的 `props`。

这也证实了我们前面中所说到的 `Provider` 本质上是一个 React 组件。而它的 `children` 也就是被 `Provider` 包裹的组件：

```jsx
const App = () => {
  return (
    <Context.Provider value={"与子同袍"}>
      <Moment />
    </Context.Provider>
  );
};
```

这就完美对应上了。

在 `beginWork` 函数中，如果当前类型的 Fiber 不需要更新，那么会在 `FinishedWork` 中止当前节点和子节点的更新。

如果当前类型 Fiber 需要更新，那么会调用不同类型 Fiber 的处理方法。`updateContextProvider` 方法就是用来更新 `Context` 的。

### updateContextProvider 函数

该函数的主要功能如下代码所示：

```ts
function updateContextProvider(
  current: Fiber | null,
  workInProgress: Fiber,
  renderLanes: Lanes
) {
  const newProps = workInProgress.pendingProps;
  const oldProps = workInProgress.memoizedProps;

  const newValue = newProps.value;

  pushProvider(workInProgress, context, newValue);

  if (enableLazyContextPropagation) {
  } else {
    if (oldProps !== null) {
      const oldValue = oldProps.value;
      if (is(oldValue, newValue)) {
        // No change. Bailout early if children are the same.
        if (
          oldProps.children === newProps.children &&
          !hasLegacyContextChanged()
        ) {
          return bailoutOnAlreadyFinishedWork(
            current,
            workInProgress,
            renderLanes
          );
        }
      } else {
        propagateContextChange(workInProgress, context, renderLanes);
      }
    }
  }

  const newChildren = newProps.children;
  reconcileChildren(current, workInProgress, newChildren, renderLanes);
  return workInProgress.child;
}
```

这个函数的执行流程可以用如下图表示：

![20251224134442](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224134442.png)

在该函数中首先会调用 `pushProvider` 函数将最新的值赋值给 `context._currentValue` 和 `context._currentValue2`。

#### pushProvider 函数详解

`pushProvider` 是一个非常关键的函数，它负责维护 `Context` 值的栈结构：

```typescript
function pushProvider<T>(
  providerFiber: Fiber,
  context: ReactContext<T>,
  nextValue: T
): void {
  if (isPrimaryRenderer) {
    push(valueCursor, context._currentValue, providerFiber);
    context._currentValue = nextValue;
  } else {
    push(valueCursor, context._currentValue2, providerFiber);
    context._currentValue2 = nextValue;
  }
}
```

这里使用了栈结构来保存 `Context` 值的历史记录。为什么需要栈？因为可能存在嵌套的 `Provider`：

```jsx
<Context.Provider value="outer">
  <Context.Provider value="inner">
    <Child /> {/* 这里会获取到 "inner" */}
  </Context.Provider>
  <Child /> {/* 这里会获取到 "outer" */}
</Context.Provider>
```

当内层的 `Provider` 完成渲染后，需要恢复外层 `Provider` 的值。这就是为什么需要用栈来维护这些值。

接下来检查旧的上下文值是否与新值相同。如果相同，则检查子树是否相同，如果相同，则直接跳过这个子树的更新并使用 `bailoutOnAlreadyFinishedWork` 进行优化。

如果上下文值不同，表示上下文发生了变化，会调用 `propagateContextChange` 函数来通知所有依赖此 `context` 的 Fiber，并标记相关 `Consumer` 需要进行更新。

通过 `reconcileChildren` 函数，对 `Provider` 的子元素进行调和，处理子元素的更新。

返回 `workInProgress.child`，即 `Provider` 的第一个子元素。

在浏览器终端有这样的对象结构，如下图所示：

![20251224120650](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120650.png)

其中 `"岂曰无衣"` 是刚开始创建时传递的初始值，而 `"与子同袍"` 是我们在调用 `Provider` 传递的值。

![20251224120700](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120700.png)

### propagateContextChange 函数

接下来我们详细讲讲这个函数，它为子组件中所有依赖此 `Context` 的组件安排一个更新。进入到该函数中，由于核心逻辑在 `propagateContextChange_eager` 中，直接看 `propagateContextChange_eager` 代码：

```ts
function propagateContextChange_eager<T>(
  workInProgress: Fiber,
  context: ReactContext<T>,
  renderLanes: Lanes
): void {
  let fiber = workInProgress.child;
  if (fiber !== null) {
    fiber.return = workInProgress;
  }
  // 从子节点开始匹配是否存在消费了当前 Context 的节点
  while (fiber !== null) {
    let nextFiber;

    const list = fiber.dependencies;
    if (list !== null) {
      nextFiber = fiber.child;

      let dependency = list.firstContext;
      while (dependency !== null) {
        // 1. 判断 fiber 节点的 context 和当前 context 是否匹配
        if (dependency.context === context) {
          // 2. 匹配时，给当前节点调度一个更新任务
          if (fiber.tag === ClassComponent) {
          }

          fiber.lanes = mergeLanes(fiber.lanes, renderLanes);
          const alternate = fiber.alternate;
          if (alternate !== null) {
            alternate.lanes = mergeLanes(alternate.lanes, renderLanes);
          }
          // 3. 向上标记 childLanes
          scheduleContextWorkOnParentPath(
            fiber.return,
            renderLanes,
            workInProgress
          );

          list.lanes = mergeLanes(list.lanes, renderLanes);
          break;
        }
        dependency = dependency.next;
      }
    } else if (fiber.tag === ContextProvider) {
    } else if (fiber.tag === DehydratedFragment) {
    } else {
    }
    fiber = nextFiber;
  }
}
```

这个函数的执行流程可以这样理解：

![20251224134650](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224134650.png)

该函数的主要功能有以下两个方面：

- 从 `ContextProvider` 的节点出发，向下查找所有 `fiber.dependencies` 依赖当前 `Context` 的节点。
- 找到消费节点时，从当前节点出发，向上回溯标记父节点 `fiber.childLanes`，标识其子节点需要更新，从而保证了所有消费了该 `Context` 的子节点都会被重新渲染，实现了 `Context` 的更新。

### Context 为什么会跳过性能优化？

`Context` 会强制安排更新，无视 `PureComponent`、`Memo`、`shouldComponentUpdate` 等优化逻辑。这是因为：

![20251224120714](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120714.png)

如上面图中代码所示，当我们 `Context` 发生了变化，就算 `memo` 包裹的组件也会重新渲染。

![20251224120723](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120723.png)

原因在于 `propagateContextChange` 函数直接在 Fiber 节点上标记了 `lanes`，这个标记的优先级高于 `memo` 的浅比较。React 在 `beginWork` 阶段会先检查 `lanes`，如果发现有更新任务，就会跳过 `memo` 的优化逻辑。

这个设计是合理的，因为 `Context` 的变化通常意味着全局状态的改变，需要立即反映到所有消费者组件上。如果允许 `memo` 阻止更新，可能会导致 UI 状态不一致。

### Provider 的嵌套行为

当子组件的上层多次使用了同一个 `Context` 的 `Provider` 时，子组件会获取离自己最近的那个 `Provider` 所提供的上下文值。也就是说，React 会沿着组件树自上而下的顺序，查找最近的 `Provider`，并使用它提供的值。

这个行为是通过前面提到的栈结构实现的。每次遇到一个 `Provider`，就会 `push` 一个新值到栈中；当离开这个 `Provider` 的作用域时，就会 `pop` 恢复之前的值。

到这里的时候，`Provider` 已经基本讲解结束，但是 `Consumer` 已经基本不适用了，现在都是在用 `useContext` 了。

## useContext Hook

在前面的例子中我们已经知道了 `useContext` 需要将 `createContext` 创建的 `Context` 作为参数进行调用。

### mount 阶段

`useContext` 在 `mount` 时主要会调用 `readContext` 函数：

![20251224120733](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120733.png)

那么我们来看看 `readContext` 函数是如何工作的，如下代码所示：

```ts
export function readContext<T>(context: ReactContext<T>): T {
  const value = isPrimaryRenderer
    ? context._currentValue
    : context._currentValue2;

  if (lastFullyObservedContext === context) {
  } else {
    const contextItem = {
      context: ((context: any): ReactContext<mixed>),
      memoizedValue: value,
      next: null,
    };
    if (lastContextDependency === null) {

      lastContextDependency = contextItem;
      currentlyRenderingFiber.dependencies = {
        lanes: NoLanes,
        firstContext: contextItem,
      };
      if (enableLazyContextPropagation) {
        currentlyRenderingFiber.flags |= NeedsPropagation;
      }
    } else {
      // Append a new context item.
      lastContextDependency = lastContextDependency.next = contextItem;
    }
  }
  return value;
}
```

在该函数中，主要有以下几个核心逻辑：

#### 创建 contextItem 对象

该对象的数据如下图所示：

![20251224120749](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120749.png)

其中 `next` 是指向下一个 `context` 项。

`contextItem` 的结构设计非常巧妙，它不仅存储了 `context` 的引用和当前值，还通过 `next` 指针构成了一个链表结构。这样做有几个好处：

1. 可以在一个组件中使用多个 `Context`
2. 遍历所有依赖的 `Context` 时效率很高
3. 内存占用小，只需要存储必要的信息

#### 构建 dependencies 链表

Fiber 上会存在多个 `dependencies`，它们以链表的形式联系到一起。如果不存在最后一个 `context dependency`，`context dependencies` 为空，那么会创建第一个 `dependency`。

如果存在最后一个 `dependency`，那么 `contextItem` 会以链表形式保存，并变成最后一个 `lastContextDependency`。

这就是我们前面中说到的 React 会沿着组件树自上而下的顺序，查找最近的 `Provider`，并使用它提供的值。

![20251224120759](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120759.png)

链表的构建过程可以用以下流程表示：

![20251224134836](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224134836.png)

#### 返回 value

最终返回 `value`，也就是 `Provider` 提供的值：

![20251224120810](https://raw.githubusercontent.com/xun082/md/main/blogs.images20251224120810.png)

返回该值之后继续执行 Fiber 树构造直到全部完成。

没了，挺简单的。

### update 阶段

在 `update` 阶段，`useContext` 的处理逻辑与 `mount` 阶段基本相同，也是调用 `readContext` 函数。但有一个关键区别：在 `update` 阶段，React 会检查 `context` 的值是否发生了变化。

如果 `context` 值没有变化，React 会尽可能复用之前的渲染结果。但如果值发生了变化，就会触发组件的重新渲染。

这个机制保证了 `Context` 的响应式特性：只要 `Provider` 的 `value` 发生变化，所有使用了 `useContext` 的组件都会自动更新。

## Context 的性能优化策略

虽然 `Context` 会跳过 `memo` 等优化，但我们仍然可以采取一些策略来优化性能：

### 拆分 Context

不要把所有状态都放在一个 `Context` 中，而是根据更新频率和使用范围拆分成多个 `Context`：

```jsx
// ❌ 不好的做法
const AppContext = createContext({
  user: {},
  theme: "light",
  locale: "zh-CN",
  config: {},
});

// ✅ 好的做法
const UserContext = createContext({});
const ThemeContext = createContext("light");
const LocaleContext = createContext("zh-CN");
const ConfigContext = createContext({});
```

这样当 `theme` 改变时，只有使用了 `ThemeContext` 的组件会重新渲染，而不会影响到使用其他 `Context` 的组件。

### 使用 useMemo 优化 value

`Provider` 的 `value` 如果是对象，每次渲染都会创建新的对象引用，导致所有消费者都重新渲染：

```jsx
// ❌ 不好的做法
function App() {
  const [user, setUser] = useState({});
  return (
    <UserContext.Provider value={{ user, setUser }}>
      <Child />
    </UserContext.Provider>
  );
}

// ✅ 好的做法
function App() {
  const [user, setUser] = useState({});
  const value = useMemo(() => ({ user, setUser }), [user]);
  return (
    <UserContext.Provider value={value}>
      <Child />
    </UserContext.Provider>
  );
}
```

### 组件拆分

将不需要使用 `Context` 的组件拆分出来，避免不必要的重新渲染：

```jsx
// ❌ 不好的做法
function Parent() {
  const theme = useContext(ThemeContext);
  return (
    <div>
      <ExpensiveComponent /> {/* 会跟着 Parent 一起重新渲染 */}
      <ThemedComponent theme={theme} />
    </div>
  );
}

// ✅ 好的做法
function Parent() {
  return (
    <div>
      <ExpensiveComponent /> {/* 不会受 Context 影响 */}
      <ThemedComponentWrapper />
    </div>
  );
}

function ThemedComponentWrapper() {
  const theme = useContext(ThemeContext);
  return <ThemedComponent theme={theme} />;
}
```

## 原理总结

通过 `React.createContext()` 创建一个 `Context` 对象。这个对象包含 `Provider` 和 `Consumer` 组件以及一些其他属性。

使用 `<Context.Provider>` 组件将需要共享的数据包裹在内，通过 `value` 属性传递数据。`Provider` 内部会：

1. 调用 `pushProvider` 更新 `context._currentValue`
2. 使用栈结构保存历史值，支持嵌套 `Provider`
3. 比较新旧值，决定是否需要传播更新

使用 `<Context.Consumer>` 组件或 `useContext` Hook 在需要的组件中访问共享数据。内部会：

1. 调用 `readContext` 读取最新的 `context._currentValue`
2. 在当前 Fiber 节点的 `dependencies` 上创建 `contextItem`
3. 构建链表结构，支持多个 `Context` 的依赖追踪

当 `Provider` 提供的数据发生变化时，会触发 `propagateContextChange` 函数：

1. 从 `Provider` 节点开始向下遍历整个子树
2. 查找所有 `fiber.dependencies` 中依赖当前 `Context` 的节点
3. 标记这些节点的 `lanes`，安排更新任务
4. 向上回溯标记父节点的 `childLanes`
5. 强制更新所有消费者组件，无视 `PureComponent`、`Memo` 等优化

整个流程形成了一个完整的发布-订阅模式，`Provider` 作为发布者，`Consumer`/`useContext` 作为订阅者，通过 Fiber 树的 `dependencies` 链表来维护订阅关系。

## 总结

巧用 `Context`，能解决你在项目中百分之 90 的场景。

`Context` 的设计体现了 React 团队对性能和易用性的平衡：

- 通过 `dependencies` 链表精确追踪依赖关系，避免不必要的全局更新
- 使用栈结构支持嵌套 `Provider`，使得 API 使用起来非常直观
- 强制更新机制保证了 UI 状态的一致性，避免了复杂的缓存失效问题
- 结合 `useMemo` 等优化手段，可以在保持简洁 API 的同时获得良好的性能

理解 `Context` 的底层原理，不仅能帮助我们更好地使用它，也能让我们更深入地理解 React 的渲染机制和 Fiber 架构。


## 学习导航

- 上一篇：[24. Suspense 源码详解](24-Suspense-源码详解.md)
- 下一篇：[26. 为什么 hooks 不能写在 if 判断里面](26-为什么-hooks-不能写在-if-判断里面.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
