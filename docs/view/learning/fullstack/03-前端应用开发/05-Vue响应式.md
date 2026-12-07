---
title: "Vue响应式"
description: "理解 ref、reactive、computed 与更新调度，把状态变化可靠地转换为页面更新。"
track: fullstack
stage: "03-前端应用开发"
order: 5
date: 2026-12-07
sources:
  - "https://vuejs.org/guide/essentials/reactivity-fundamentals.html"
  - "https://vuejs.org/guide/essentials/computed.html"
  - "https://vuejs.org/guide/essentials/watchers.html"
---

# Vue响应式

<MechanismDiagram id="vue-computed-cache-invalidation" title="computed：按依赖缓存与按需重新求值" />

**读图：** 左列展示首次读取时运行纯 getter、收集依赖并保存结果。右列展示后续流程：源依赖变化使缓存可能需要更新，再次读取时判断能否复用；需要更新才回到 getter，否则返回缓存。虚线是重新计算的条件分支，不表示每次源变化都立即执行 getter。DOM 更新和异步请求属于另一层生命周期。

<MechanismDiagram id="vue-reactive-dependency-flow" title="Vue 响应式：读取依赖与写入通知" />

**读图：** 左列描述副作用执行期间的读取：通过代理访问属性，track 把当前副作用关联到对应目标与键。右列从代理写入开始，只有写入成功并符合变化语义才通知相关依赖，随后由调度策略安排执行。虚线返回重读过程，分支变化时依赖也要维护；trigger 不是直接修改 DOM 的同义词。

## 目标与前置

响应式表示依赖某个状态的计算或界面，在状态改变后能被安排更新。掌握 JavaScript 对象和基本 TypeScript 后，本篇在 Vue 3 的单文件组件中观察 ref、computed 和 DOM 更新。把示例作为已创建 Vue TypeScript 项目的 App.vue，使用该项目开发脚本启动。

## 依赖如何被跟踪

ref 把值放入带 value 的容器；读取和修改 value 可以被 Vue 跟踪。模板中常见的顶层 ref 会自动解包，因此模板不用总写 value。reactive 为对象创建代理，通过属性访问跟踪依赖；不要绕开代理去改原始对象，再期待视图自动更新。

computed 声明派生值，根据实际读取的响应式依赖缓存结果。watch 用于状态变化引发副作用，例如发送请求，二者目的不同。能从 tasks 算出的完成数，不应再维护另一份独立计数，否则增删任务时容易不同步。

## 一个可操作的任务列表

~~~vue
<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
const tasks = ref([{ id: "t1", title: "理解响应式", done: false }]);
const doneCount = computed(() => tasks.value.filter(task => task.done).length);
const message = ref("");
async function finish() {
  tasks.value[0].done = true;
  await nextTick();
  message.value = "相关 DOM 更新已刷新";
}
</script>

<template>
  <h1>WorkspaceHub</h1>
  <p>已完成 {{ doneCount }} / {{ tasks.length }}</p>
  <label v-for="task in tasks" :key="task.id">
    <input v-model="task.done" type="checkbox">{{ task.title }}
  </label>
  <button type="button" @click="finish">完成第一项</button>
  <p>{{ message }}</p>
</template>
~~~

初始显示 0 / 1，勾选或点按钮后显示 1 / 1。脚本访问 tasks.value，模板访问 tasks；computed 无需手动刷新。nextTick 等待 Vue 本轮 DOM 更新完成，不保证图片加载结束、浏览器已完成所有绘制，也不是等待网络请求的工具。

这里数组元素稳定存在，所以访问第一个元素成立。真实列表可能为空，应先检查；类型配置若启用更严格的数组索引检查，也会要求显式判断。演示不应扩展成“所有数组下标都安全”的规则。

## 常见失去关联的地方

从 reactive 对象解构一个原始值，可能只取出当时值，失去与原属性的响应联系；需要时使用 toRef、toRefs 或在表达式中访问原代理。Vue 对 props 解构有编译器支持与版本细节，不应把普通对象解构的规则不加区分地套到所有脚本语法。

watch 里反复改被监听值容易形成循环。异步监听还要清理旧请求，避免慢结果覆盖新状态。把纯派生计算放 computed，把副作用放明确流程，才能看懂状态从哪里变化。

响应式对象越大不一定越方便。上传大文件、第三方编辑器实例等外部对象可能不需要深层代理，应按用途考虑浅层引用或边界隔离。性能问题先看更新范围与实际渲染量，不能仅靠把所有变量换成某一种 API。

## 练习与验收

模板里的 key 用于识别节点身份，不只是消除控制台提示。用数组位置作 key，在插入或重新排序时可能复用错误的输入控件状态。任务有稳定 ID 时应使用它，让响应式数据身份和组件实例身份保持一致。

增加新建和删除任务，使用稳定 ID 作为 key，确认完成数始终正确。将完成率用 computed 表达，不单独保存百分比。验收时说明依赖在哪次读取中被建立、为何不手动查询 DOM 更新文本，以及 nextTick 能和不能保证什么。

## 官方参考

[响应式基础](https://vuejs.org/guide/essentials/reactivity-fundamentals.html) 解释代理与 ref；[计算属性](https://vuejs.org/guide/essentials/computed.html) 与 [侦听器](https://vuejs.org/guide/essentials/watchers.html) 区分计算和副作用。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
