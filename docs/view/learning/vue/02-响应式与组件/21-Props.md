---
title: "Props：单向数据流与本地草稿"
description: "定义组件输入与所有权，区分直接读取、派生值和可取消编辑草稿。"
track: vue
stage: "02-响应式与组件"
order: 21
date: 2026-12-04
sources:
  - https://vuejs.org/guide/components/props.html
  - https://vuejs.org/guide/typescript/composition-api.html
---

# Props：单向数据流与本地草稿

<MechanismDiagram id="vue-model-state-ownership" title="v-model：语法双向，数据所有权仍明确" />

**读图：** 左侧父级持有权威状态，将当前值通过 prop 传给子组件；右侧子组件读取并展示，在输入时发出约定的 update 事件。父级接到事件后校验与赋值，下一次渲染再把新值传下来。原生输入的指令实现还处理具体 DOM 事件、组合输入与值同步，不能把任意自定义组件当成天然支持 v-model。defineModel 是这份协议的便捷表达，不会取消服务端校验或让每个对象都深度不可变。

## 目标与前置

定义组件输入与所有权，区分直接读取、派生值和可取消编辑草稿。

前置：[20 生命周期：挂载、更新与卸载清理](20-生命周期.md)；能读 JavaScript 对象、数组与函数。

## 父级拥有源数据

props 是组件输入，子组件读取并呈现，不应直接重新赋值。对象 props 的嵌套字段技术上可能可改，但会影响父状态，使数据流隐蔽；除非组件契约明确，否则用事件请求父级更新。单向不是禁止交互，而是交互通过清楚输出表达意图。

复制 prop 到 ref 得到本地初始值，父后续变化不自动同步。对编辑草稿这可能正是需求，但应说明何时重置、提交和取消。若只想派生显示，computed 直接读 props；若要持续引用用 toRef getter，不能简单解构后假定所有版本都保持响应。Vue 编译器对 props 解构有版本相关行为，教学以显式 props.title 更容易跨例子理解。

输入类型与默认值有公共契约。必填、可选、默认对象工厂和运行时校验要清楚，TypeScript 主要开发时检查，外部 API JSON 仍需运行时验证。父传 string false 与布尔 false 不同，模板类型检查有帮助。组件不能用默认值掩盖必需业务字段缺失。

## 复用和边界

基础组件接收通用值，业务组件接领域对象，页面组合数据与请求。不要把全部后端响应原样透传，使组件依赖很多无关字段。props 越大越难维护和测试；明确字段与事件也方便 Storybook 或组件测试独立挂载。attrs 和 props 的透传区别后续组件封装讲。

示例同文件定义子组件，父状态改变就显示，不依赖隐藏文件。它用渲染函数避免第二个 SFC 文件，真正业务通常拆独立 .vue。重点是父更新输入，子不写源。

## 机制与设计

### 草稿策略

本地草稿允许暂时与源不同，提交发事件，取消重置。父源在编辑中更新时要定义冲突策略，不能一个 watch 悄悄覆盖用户输入。

### 接口最小化

只传需要字段，稳定 ID 保留对象身份。输入校验与服务端授权不同，组件 props 正确不表示当前用户可编辑该资源。

## 完整最小示例

父按钮更新 title，子通过 props 读取。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_21.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
const Card = defineComponent({ props: { title: { type: String, required: true } }, setup(props) { return () => h('h2', props.title) } })
const title = ref('初始标题')
</script>
<template><main><Card :title="title" /><button @click="title = '父级更新'">修改父状态</button></main></template>
```

### 输入与可观察结果

子标题随父按钮更新，子组件没有修改 props。

setup 中闭包每次渲染读 props.title，保持关系。直接 const title=props.title 则可能只保存初值，接口语义会不同。

## 常见故障与边界

嵌套改 prop 隐蔽影响父级，复制初值后误以为同步，默认空值掩盖缺字段。编译宏与解构行为按版本核对。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

实现可取消草稿，父更新时显示冲突提示而非覆盖。测试必填缺失与父连续更新，说明哪份数据是权威源。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/components/props.html)
- [官方参考 2](https://vuejs.org/guide/typescript/composition-api.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[20 生命周期：挂载、更新与卸载清理](20-生命周期.md)

下一课：[22 Emits：组件事件与载荷契约](22-Emits.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
