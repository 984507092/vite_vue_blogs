---
title: "Slots：内容分发、作用域与渲染职责"
description: "使用默认、具名与作用域插槽，让组件复用结构而不控制所有内容。"
track: vue
stage: "02-响应式与组件"
order: 23
date: 2026-12-04
sources:
  - https://vuejs.org/guide/components/slots.html
---

# Slots：内容分发、作用域与渲染职责

## 目标与前置

使用默认、具名与作用域插槽，让组件复用结构而不控制所有内容。

前置：[22 Emits：组件事件与载荷契约](22-Emits.md)；能读 JavaScript 对象、数组与函数。

## 组件提供结构，调用方提供内容

props 适合传数据，slot 适合传可组合的界面。卡片定义边框和区域，调用方提供标题、正文与动作，比一个组件塞十几个条件 props 更灵活。默认插槽用于主要内容，具名插槽表达位置，fallback 提供没有内容时的默认显示。不是所有文本都要插槽，简单字符串 prop 更清楚。

插槽内容在父作用域编译，不能直接访问子内部变量。子若需要把行数据交给父渲染，通过 slot props 显式暴露，这就是作用域插槽。它传的是渲染所需数据，不是让父随意修改子状态；修改依然用事件或动作。理解谁拥有数据、谁负责渲染能避免作用域混乱。

列表组件常用作用域插槽，自身管理数据布局，父决定每行表现。key 应在实际列表身份位置稳定，插槽返回多个节点时仍需考虑结构。不要把插槽当异步请求入口，在渲染函数里做外部副作用；父插槽可能随依赖反复执行。

## API 设计与样式

插槽越多接口越复杂，先找真正扩展点。动作区与标题区有语义，任意十个 unnamed 区域则难维护。组件样式 scoped 不会完全控制父提供内容，slot 样式有专门规则，主题应使用公开 class 或 CSS 变量，而非深层穿透所有结构。

测试覆盖未提供插槽、提供默认内容、具名区域与作用域载荷。组件库文档清楚列插槽名字和数据类型。TypeScript 可用 defineSlots 提供开发提示，但运行时仍是渲染约定，不验证业务权限。下面用同文件渲染函数组件展示具名和数据分发。

## 机制与设计

### 父作用域

插槽表达式读父绑定，子内部值需显式 slot props。不要因视觉嵌套就认为变量作用域也嵌套；模板结构和 JavaScript 作用域是不同层。

### 扩展点

插槽让调用方决定局部 UI，props 保持数据接口。过多插槽可能暴露内部布局，重构困难；公开语义稳定区域更可维护。

## 完整最小示例

卡片调用 title 与 default 插槽，并把状态交给正文。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_23.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { defineComponent, h } from 'vue'
const Card = defineComponent({ setup(_, { slots }) { return () => h('section', [h('header', slots.title?.() ?? '默认标题'), h('div', slots.default?.({ status: 'ready' }))]) } })
const owner = 'Alice'
</script>
<template><Card><template #title><h2>{{ owner }} 的卡片</h2></template><template #default="{ status }"><p>子组件状态：{{ status }}</p></template></Card></template>
```

### 输入与可观察结果

标题使用父 owner，正文使用子显式传出的 status ready。

两个作用域通过插槽参数连接，没有神秘跨作用域访问。真实列表应给载荷类型，别把可变内部对象全部暴露。

## 常见故障与边界

视觉子树不等变量作用域，插槽内副作用会重复，样式穿透不稳定。为每个小文本建 slot 会使接口过度复杂。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

加入具名 actions 和 fallback，测试缺失插槽。做一个列表插槽只暴露 item 与 index，修改通过事件而非直接写 item。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/components/slots.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[22 Emits：组件事件与载荷契约](22-Emits.md)

下一课：[24 样式：scoped、动态 class 与 CSS 变量](24-样式与scoped.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
