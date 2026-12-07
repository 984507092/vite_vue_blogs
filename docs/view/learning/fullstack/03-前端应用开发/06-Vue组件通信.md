---
title: "Vue组件通信"
description: "用 props、事件与插槽定义组件契约，让任务行保持清晰的数据所有权。"
track: fullstack
stage: "03-前端应用开发"
order: 6
date: 2026-12-07
sources:
  - "https://vuejs.org/guide/components/props.html"
  - "https://vuejs.org/guide/components/events.html"
  - "https://vuejs.org/guide/components/slots.html"
  - "https://vuejs.org/guide/components/provide-inject.html"
---

# Vue组件通信

<MechanismDiagram id="fullstack-component-state-owner" title="组件通信：拥有者更新，子组件报告意图" />

**读图：** 父组件持有任务事实，经 props 将当前显示值与禁用状态交给任务行。任务行收到点击后只发送带稳定 ID 的修改意图，由父组件检查、请求服务端并决定是否更新；失败保留原值并展示原因。右列的插槽仅定制展示，provide/inject 仅传递上下文，都不能自动转移所有权。对象 props 的嵌套对象可能技术上可改，但偷偷改写会绕开拥有者，令保存、权限和失败恢复失去统一入口。

## 目标与前置

组件是可以复用的界面与行为单元。会使用 Vue 响应式后，本篇把任务行拆成子组件，明确谁拥有状态、谁提出修改意图。以下为 Vue 3、TypeScript 单文件组件，放在同一个 src 目录后由 App.vue 引用。

## 单向数据流

props 是父组件传入的只读接口，事件是子组件向外报告的意图。父组件拥有任务数组，子组件负责展示和交互，点击后发出事件，由父组件决定是否修改。这样所有修改集中在拥有者，后续加入权限或保存请求时有明确位置。

对象 props 的嵌套值在 JavaScript 层面可能仍可被修改，但这会让子组件偷偷改变父状态，应通过约定和结构避免。组件事件不会像原生 DOM 事件一样自动跨多层冒泡，需要明确转发或采用合适共享机制。

## 拆分一行任务

~~~vue
<!-- TaskRow.vue -->
<script setup lang="ts">
defineProps<{ task: { id: string; title: string; done: boolean } }>();
const emit = defineEmits<{ toggle: [id: string] }>();
</script>
<template>
  <li>
    <span>{{ task.title }}：{{ task.done ? "完成" : "未完成" }}</span>
    <button type="button" @click="emit('toggle', task.id)">切换</button>
    <slot name="extra"></slot>
  </li>
</template>
~~~

~~~vue
<!-- App.vue -->
<script setup lang="ts">
import { ref } from "vue";
import TaskRow from "./TaskRow.vue";
const tasks = ref([{ id: "t1", title: "拆分组件", done: false }]);
function toggle(id: string) {
  const task = tasks.value.find(item => item.id === id);
  if (task) task.done = !task.done;
}
</script>
<template>
  <ul>
    <TaskRow v-for="task in tasks" :key="task.id" :task="task"
             @toggle="toggle">
      <template #extra><small>演示任务</small></template>
    </TaskRow>
  </ul>
</template>
~~~

点按钮应在完成和未完成间切换。子组件只发送 ID，父组件查找并修改任务；插槽让调用方提供额外展示内容，无需让任务行知道每种业务标签。具名插槽是可替换的界面区域，不应承担隐蔽的状态修改。

## 何时使用其他通信方式

v-model 适合“值加更新事件”的双向绑定契约，不意味着子组件可以随意修改所有父对象。多个字段和复杂保存流程，显式事件往往更容易说明。父组件通过 ref 调用子组件公开方法适合聚焦等命令式需求，不应成为常规数据同步通道。

provide/inject 让深层后代获取上下文，适合主题、表单上下文或模块内共享服务。它降低逐层传参，但会隐藏依赖，且不能自动解决数据所有权。跨路由的长期共享状态可以放 store；一个输入框的临时值通常留在本地。

组件边界应围绕职责和变化原因，而非每十行模板拆一个文件。把请求、权限与展示塞进一个难复用组件，会限制后续组合；把所有逻辑抽到外部又可能导致读代码来回跳。先让接口简洁，再根据真实复用需求拆分。

## 练习与验收

事件名还应描述意图而非实现。例如 request-delete 表达用户请求删除，不应让调用方误以为资源已永久移除。服务端失败时，父组件可以保留原项并展示错误。把“点击了什么”和“操作已经成功”区分开，有助于后续接入异步保存和撤销流程。

增加 delete 事件，父组件确认后再删除。让子组件接收 disabled 状态并展示原因，避免自行判断当前用户权限。验收时说明谁拥有任务、事件携带什么、插槽负责什么，并确认不存在对 props 的隐式修改。

## 官方参考

[Props](https://vuejs.org/guide/components/props.html) 定义单向流；[组件事件](https://vuejs.org/guide/components/events.html)、[插槽](https://vuejs.org/guide/components/slots.html) 与 [依赖注入](https://vuejs.org/guide/components/provide-inject.html) 提供不同组合方式。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
