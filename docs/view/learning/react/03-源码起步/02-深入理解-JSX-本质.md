---
title: "深入理解 JSX 本质"
description: "React 源码系列第 2 篇：深入理解 JSX 本质。保留来源正文，主要对应 React 18 内部实现。"
stage: "03-源码起步"
source: "D:/个人资料-lsa/React 源码/2. 深入理解 JSX 本质.md"
sourceType: "imported-note"
checkDate: "2026-12-04"
---

# 深入理解 JSX 本质

<MechanismDiagram id="engineering-ast-transform-boundaries" title="源码转换：AST、生成与独立检查" />

**读图：** 左列按解析、访问转换、生成和运行组成语法处理链，Source Map把生成位置连接回源码。右列是独立检查路径：类型检查可以拒绝语法合法但类型错误的程序，运行时解析再验证外部未知输入。横向虚线表示同一项目需要额外检查，不表示Babel、SWC或Oxc默认替你运行完整TypeScript检查器。

> **来源说明**：本页整理自用户提供的本地资料「2. 深入理解 JSX 本质.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。本系列主要讲解 React 18 的内部实现；React 19 的公共 API 与行为请以 [React 学习文档](https://react.dev/learn/) 和 [API 参考](https://react.dev/reference/react) 为准，内部函数、文件位置及调度细节可能已经变化。

**阅读准备**：先完成[入门与组件](../01-入门与组件/index.md)及[知识清单项目](../02-项目实战/index.md)，再带着一个具体问题追踪源码。

JSX 是一种类 XML 的语法，用于扩展 JavaScript，使开发者能在代码中直接编写结构化的 HTML。由于浏览器无法直接执行 JSX，它需通过 Babel 等工具编译为标准 ECMAScript，再由 React 渲染器（如 React DOM）将组件渲染到目标平台，如浏览器、移动端或 WebGL 场景等。

在 React 中，JSX 通常将结构（HTML）、样式（CSS）和行为（JS）整合在一个组件文件中。与传统的“技术维度分离”不同，这种“关注点分离”更注重组件功能的完整性。一个组件的主要职责是将某一部分 UI 渲染到屏幕，因此相关的所有代码集中在一起能提升内聚性、降低耦合度，也更利于维护和复用。

## JSX 原理

本质上，JSX 是 React.createElement(type, props, ...children) 的语法糖。在旧的 JSX 编译方式中，所有 JSX 节点都会被编译为 React.createElement(...)，最终生成一个 ReactElement 对象。

> 自 React 17 起，引入了新的 JSX 转换机制，JSX 会被编译为调用 jsx/jsxs 函数（来自 react/jsx-runtime），但其本质依然是生成 ReactElement。

ReactElement 对象的数据结构如下:

```tsx
export type Source = {|
  fileName: string,
  lineNumber: number,
|};

export type ReactElement = {|
  $$typeof: any,
  type: any,
  key: any,
  ref: any,
  props: any,
  _owner: any,
  _source: Source,
|};
```

Source 类型表示一个包含源码文件信息的对象，其中 `fileName` 表示源码文件的文件名类型是字符串，`lineNumber` 表示代码所在的行号类型是数字。

ReactElement 类型表示一个 React 元素的结构，包含了创建 React 元素所需的所有信息。`$$typeof` 是一个特殊属性用于标识这个对象是一个 React 元素，通常是一个 Symbol 值表示 React 元素的类型。`type` 表示 React 元素的类型，可以是一个字符串（如 'div'、'span'）也可以是一个 React 组件（类组件或函数组件），在 reconciler 阶段会根据 type 执行不同的逻辑。`key` 是 React 元素的唯一标识符用于高效地识别哪些元素发生了变化、被添加或被移除。`ref` 用于获取对 React 元素或组件实例的引用。`props` 包含传递给 React 元素的属性和子元素。`_owner` 记录创建本对象的 Fiber 节点，还未与 Fiber 树关联之前该属性为 null。`_source` 指向 Source 类型，包含创建该元素的源码位置（文件名和行号），用于错误报告和调试。

React 的元素类型主要包括以下这些节点：

```js
export const REACT_ELEMENT_TYPE = Symbol.for("react.element");
export const REACT_PORTAL_TYPE = Symbol.for("react.portal");
export const REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
export const REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
export const REACT_PROFILER_TYPE = Symbol.for("react.profiler");
export const REACT_PROVIDER_TYPE = Symbol.for("react.provider");
export const REACT_CONTEXT_TYPE = Symbol.for("react.context");
export const REACT_SERVER_CONTEXT_TYPE = Symbol.for("react.server_context");
export const REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
export const REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
export const REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list");
export const REACT_MEMO_TYPE = Symbol.for("react.memo");
export const REACT_LAZY_TYPE = Symbol.for("react.lazy");
export const REACT_SCOPE_TYPE = Symbol.for("react.scope");
export const REACT_OFFSCREEN_TYPE = Symbol.for("react.offscreen");
export const REACT_LEGACY_HIDDEN_TYPE = Symbol.for("react.legacy_hidden");
export const REACT_CACHE_TYPE = Symbol.for("react.cache");
export const REACT_TRACING_MARKER_TYPE = Symbol.for("react.tracing_marker");
```

这些 `$$typeof` 值是 React 内部实现的关键部分，通过它们 React 可以识别不同类型的 React 元素和组件并进行相应的处理。

JSX 到 ReactElement 的转换流程如下图所示：

![20260116010831](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116010831.png)

如下图代码所示，我们在前面讲到的属性都能在控制台上一一显示出来：

![20240710231027](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240710231027.png)

ReactElement 对象在控制台中的展示如下：

![20240710231132](https://raw.githubusercontent.com/xun082/md/main/blogs.images20240710231132.png)

## React 为什么需要 `$$typeof`

在 React 中，`$$typeof` 和 `Symbol.for` 被用来标识和区分不同类型的 React 元素。这些标识符不仅帮助 React 正确渲染元素，还能防止潜在的安全问题和结构伪造。

### 为什么使用 `Symbol.for`？

`Symbol.for(key)` 会在全局符号注册表中查找 `key`，如果存在则返回该符号，否则创建一个新的。这保证了即使跨模块或作用域，使用相同字符串获取的 Symbol 也是同一个对象。

React 通过定义一组专用 Symbol 来表示不同类型的元素：

```js
Symbol.for("react.element");
Symbol.for("react.fragment");
Symbol.for("react.lazy");
Symbol.for("react.provider");
```

### 防伪机制举例

假设有恶意用户伪造一个对象试图欺骗 React：

```js
const fakeElement = {
  type: "div",
  props: { className: "fake", children: "Malicious content" },
  key: null,
  ref: null,
};
```

如果 React 仅通过 `type` 和 `props` 判断元素是否合法就很容易被伪造。但通过检查 `$$typeof` 是否为 `Symbol.for('react.element')` 就能有效防止这类攻击——因为攻击者无法伪造全局唯一的 Symbol。这个机制确保了只有通过 React 官方 API 创建的元素才能被正确渲染，从而防止了潜在的安全漏洞。

### 核心验证逻辑：`isValidElementType`

React 使用 `isValidElementType` 函数来判断 `type` 是否为合法的 React 元素类型。这个函数是 React 内部用于类型校验的关键逻辑，无论组件是原生标签、函数、类、懒加载组件还是上下文对象，只要满足这些规则就会被视为合法。

下面是 `isValidElementType` 的核心源码实现：

```js
export default function isValidElementType(type) {
  if (typeof type === "string" || typeof type === "function") return true;

  if (type === REACT_FRAGMENT_TYPE || type === REACT_STRICT_MODE_TYPE || ... ) return true;

  if (typeof type === "object" && type !== null) {
    return (
      type.$$typeof === REACT_LAZY_TYPE ||
      type.$$typeof === REACT_MEMO_TYPE ||
      type.$$typeof === REACT_CONTEXT_TYPE ||
      ...
    );
  }

  return false;
}
```

`isValidElementType` 的验证流程如下图所示：

![20260116010920](https://raw.githubusercontent.com/xun082/md/main/blogs.images20260116010920.png)

### 安全意义

通过 `$$typeof` + `Symbol.for(...)` 机制 React 能防止伪造元素被错误渲染，增强服务端渲染和客户端校验时的数据完整性，提高调试和错误检测的准确性（如丢失标记的元素会触发警告或错误）。这种机制不仅提升了 React 的鲁棒性也为其构建可靠的大型应用提供了底层保障。

## 总结

每个 DOM 元素本质上都可以用一个 JavaScript 对象来描述，其核心结构无非是 `tagName`（标签名）、`props`（属性）、`children`（子元素）。例如以下 HTML：

```html
<div class="box" id="content">
  <div class="title">Hello</div>
  <button>Click</button>
</div>
```

可等价表达为：

```js
{
  tag: "div",
  attrs: { className: "box", id: "content" },
  children: [
    { tag: "div", attrs: { className: "title" }, children: ["Hello"] },
    { tag: "button", attrs: null, children: ["Click"] }
  ]
}
```

虽然完全用 JavaScript 对象可以表达整个 UI 结构，但当页面变得复杂时这种方式会显得冗长而不直观。为了解决这个问题 React 引入了 JSX——一种在 JavaScript 中直接书写类 HTML 结构的语法扩展，使 UI 描述更简洁、更接近 HTML 书写习惯。JSX 会在编译阶段被转换成 `React.createElement(...)` 调用，进一步生成一个标准的 JavaScript 对象用于描述元素的结构（标签名、属性、子节点等）。换句话说 React 利用 JSX 提供了一种更人性化的方式来构建 UI 对象结构，本质依然是构造 JavaScript 对象。

React 构造指的是 React 库中的 `React.createElement` 方法，它是将 JSX 转换为 JavaScript 对象结构的关键步骤。完整渲染流程如下：首先是 JSX，开发者书写的 React 组件代码使用类似 HTML 的语法来描述 UI。然后是 Babel 编译 + React 构造，JSX 代码会被 Babel 编译为 `React.createElement(...)` 调用，由 React 构造出 JavaScript 对象描述组件结构：

```jsx
// JSX 写法
const element = <div className="box">Hello World</div>;

// 编译后
const element = React.createElement("div", { className: "box" }, "Hello World");
```

编译后的 `element` 是一个 ReactElement 对象，本质上是对 UI 结构的抽象描述（虚拟 DOM）。最后是 ReactDOM.render 渲染为真实 DOM，调用 `ReactDOM.render(...)` 将这些 JavaScript 对象转化为真实 DOM 元素并挂载到页面中：

```js
ReactDOM.render(element, document.getElementById("root"));
```

最终整个组件渲染完成页面 UI 随之更新。这个流程体现了 React 的核心思想：通过描述性代码（JSX）生成结构化对象，由 React 驱动渲染并更新真实 DOM。

JSX 到真实 DOM 的完整渲染流程如下图所示：

![20250729200104](https://raw.githubusercontent.com/xun082/md/main/blogs.images20250729200104.png)


## 学习导航

- 上一篇：[1. 如何阅读大型项目源码](01-如何阅读大型项目源码.md)
- 下一篇：[3. 通过 Babel 了解 JSX 构成](03-通过-Babel-了解-JSX-构成.md)
- 返回[本阶段目录](./index.md)或[React 学习路线](../index.md)。

**练习验收**：画出本文最重要的函数调用关系，用一个最小组件解释它解决的问题，并记录阅读的 React 源码 tag 或 commit。内部实现与公共 API 的结论分开记录。
