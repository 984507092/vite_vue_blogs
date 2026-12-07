---
title: "VNode：界面描述与节点唯一性"
description: "理解虚拟节点的类型、属性和子节点，区分描述对象与真实 DOM。"
track: vue
stage: "04-原理与源码"
order: 46
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/rendering-mechanism.html
---

# VNode：界面描述与节点唯一性

<MechanismDiagram id="vue-keyed-diff-identity-movement" title="Vue keyed diff：复用身份与移动节点" />

**读图：** 从新旧子列表比较开始，算法先处理可直接对齐的前后区域，再在剩余区域按 key 与类型寻找可复用节点；缺失旧身份需要卸载，新身份需要挂载。对于已匹配的中间区域，Vue 的 keyed children 实现可用旧索引序列和最长递增子序列减少移动。图展示机制步骤，不把它当成任意输入的复杂度或最少DOM操作保证。重复 key、索引充当身份或不稳定类型会破坏你希望保留的组件状态。

## 目标与前置

理解虚拟节点的类型、属性和子节点，区分描述对象与真实 DOM。

前置：[45 trigger：变化分类与副作用调度](45-触发更新trigger.md)；能读 JavaScript 对象、数组与函数。

## VNode 是渲染描述

VNode 表示某次渲染希望得到的节点，含类型、props、key 和 children 等。它不是 DOM 元素，也不是可随意复用的静态数据；运行时可能附挂实例和真实元素引用。模板编译生成渲染函数，h 也可手写 VNode。用户通常使用模板，原理学习通过 h 看清两者关系。

节点类型可能是原生标签、组件、文本、Fragment 或特殊内置。不同类型更新策略不同，不能把所有节点都当 div 递归比较。props 中事件和 DOM 属性有专门处理，children 也可为文本、数组或插槽。一个通用 JSON 结构不等于完整 VNode，手写教材应标明抽象范围。

同一个 VNode 对象不应在同一树多处复用，真实节点需要唯一身份；需要重复结构每次生成新节点或按 API clone。key 描述同级业务身份，不是 VNode 对象地址。组件状态属于实例，VNode 是一次描述，混淆会导致重排和缓存理解错误。

## 性能与编译信息

Vue 编译器能标记静态和动态部分，运行时据提示减少比较。虚拟 DOM 不意味着每次都全树扫描，也不意味着比手写 DOM 永远快；它提供声明式统一模型，性能依结构、编译与更新模式。不要把对象数量当唯一性能指标，实际 DOM、布局和数据计算也耗时。

下面真实 h 创建节点并检查类型和子内容，不挂浏览器。后面 Diff 讲如何比较前后描述，Scheduler 讲何时执行；分开后能避免把“生成对象”“复用节点”“刷新 DOM”混成一个步骤。

## 机制与设计

### 描述与实例

VNode 描述期望，组件实例保存状态，DOM 是实际输出。更新可能复用实例与元素，但描述是新一轮产物；不要把旧描述当当前状态。

### 唯一性

渲染相同结构应创建独立节点，key 稳定而 VNode 对象独立。手动缓存 VNode 有边界，优先让编译器处理静态优化。

## 深入设计与验证

### 子节点形状

原生元素 children 与组件 slots 不同，文本、数组和 Fragment 也有不同处理路径。手写 h 时保持合法形状，组件插槽用函数表达延迟渲染，避免把所有子内容提前求值。模板编译器替你生成这些约定，理解后再用 render API，别只因能拼对象就绕过框架校验。

### 静态与动态信息

编译器可提升静态节点、标注动态属性，运行时据提示跳过无关比较。新 VNode 不意味着全部 DOM 重建，旧 DOM 可复用；相反复用同一个 VNode 对象也不保证正确。测试以节点身份和实际输出为准，避免从对象数量推断性能。

### 公共 H 接口

h 是公共创建入口，内部 VNode 字段会随版本优化。业务不要手工填一大堆内部 flag，也不要把运行时附加引用序列化当持久状态。需要存界面配置时设计自己的 schema，再映射到受控组件。

## 核心边界再验证

### VNode 与持久化配置

VNode 可能携带函数、组件对象和运行时引用，不适合当数据库协议。低代码平台应存受控字段模型，验证后映射到白名单组件；不能将任意用户字符串当标签、事件或模板执行。界面描述与可执行代码有边界，序列化看起来像 JSON 不等于安全。

### 宿主无关性

runtime-core 的描述可由不同宿主渲染，浏览器 runtime-dom 实现元素操作。VNode 本身不提供布局、事件安全或网络能力。理解这一层帮助区分服务器字符串渲染、浏览器 DOM 和其他渲染目标，不能从同名节点推断所有环境行为相同。

### 测试重点

检查类型、key 和子结构只是第一层；组件测试还看状态复用和事件，浏览器看真实布局与焦点。不要以 isVNode 为真就认为产物可以在任何位置重复挂载。

## 完整最小示例

用真实 h 生成带 key 的列表节点。

保存在 examples/vue-workbench/lessons/lesson_46.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_46.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { h, isVNode } from 'vue'
const items = [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }]
const tree = h('ul', { class: 'list' }, items.map(item => h('li', { key: item.id }, item.title)))
assert(isVNode(tree))
assert.equal(tree.type, 'ul')
assert.equal(tree.children[0].key, 'a')
assert.notEqual(tree.children[0], tree.children[1])
console.log(tree.type, tree.children.map(child => child.key))
```

### 输入与可观察结果

节点类型 ul，子 key a、b，两对象独立。

真实 VNode 内部字段不是都稳定公共接口，例子只读取常用描述。没有挂载 DOM，不能据此断言真实更新性能。

## 常见故障与边界

复用同一 VNode 多位置、把 VNode 当 DOM、所有类型同处理、以虚拟 DOM 名称推断速度。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

用模板与 h 表达同一卡片，比较结构。创建新一轮列表并保持 key，说明对象变了为何实例仍可复用。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/rendering-mechanism.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[45 trigger：变化分类与副作用调度](45-触发更新trigger.md)

下一课：[47 Diff：身份匹配与最小移动的边界](47-Diff.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
