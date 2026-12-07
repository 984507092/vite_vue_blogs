---
title: "v-model：输入状态与双向绑定契约"
description: "掌握文本、复选和选择绑定，理解双向语法背后的单一数据源。"
track: vue
stage: "01-基础与模板"
order: 11
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/forms.html
---

# v-model：输入状态与双向绑定契约

<MechanismDiagram id="vue-model-state-ownership" title="v-model：语法双向，数据所有权仍明确" />

**读图：** 左侧父级持有权威状态，将当前值通过 prop 传给子组件；右侧子组件读取并展示，在输入时发出约定的 update 事件。父级接到事件后校验与赋值，下一次渲染再把新值传下来。原生输入的指令实现还处理具体 DOM 事件、组合输入与值同步，不能把任意自定义组件当成天然支持 v-model。defineModel 是这份协议的便捷表达，不会取消服务端校验或让每个对象都深度不可变。

## 目标与前置

掌握文本、复选和选择绑定，理解双向语法背后的单一数据源。

前置：[10 key：节点身份与状态复用](10-列表身份key.md)；能读 JavaScript 对象、数组与函数。

## 双向语法仍有明确数据源

v-model 根据控件类型绑定 value 或 checked，并监听对应输入事件更新状态。它减少样板代码，不代表数据可以随意多处修改。输入初始值来自 JavaScript 状态，不靠静态 value 属性；文本用空字符串，复选框用布尔或集合，选择用明确选项值。状态类型先定义，避免字符串和数字混杂。

文本输入默认按输入更新，lazy 改为 change，trim 处理两端空白，number 尝试数值转换但空输入和无法转换仍需边界处理。不要把 number 当完整校验，业务还要有限值、范围和精度。金额等需要更严格十进制设计，前端输入体验与真实财务计算不同。

复选框可绑定布尔或数组，多选值应稳定；select 的值可能是字符串、数字或对象，但跨请求对象身份易变化。选择组件最好使用 ID，提交时由业务校验允许集合。禁用字段不一定意味着服务端可相信该值，用户能修改客户端状态。

## 验证与提交分离

绑定负责同步输入，验证负责判断业务，提交负责副作用。表单应有标签、错误关联和统一 submit 入口；不要每输入一个字就发真实业务请求。异步校验需防竞态和取消，提交中防重复，失败保持用户输入便于修正。原生校验和自定义校验可以组合，但错误信息应一致。

自定义组件的 v-model 另有 modelValue 与 update:modelValue 契约，后续 props/emits 和组件设计展开。直接改 prop 不是合法双向绑定。理解语法展开后，更容易设计受控输入组件，避免父子各存一份互相 watch 同步。

## 机制与设计

### 类型与空值

输入框的空字符串不是数字零，未选择也不应误作第一个有效值。提交前校验并归一化，保留用户原输入用于错误反馈。

### 可访问表单

label 与 id 对应，错误可被辅助技术读取，按钮有 type。键盘提交与点击走同一逻辑，不只依赖鼠标事件。

## 完整最小示例

三种控件绑定同一份状态，提交显示快照。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_11.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { ref } from 'vue'
const name = ref('')
const accepted = ref(false)
const team = ref('')
const result = ref('')
function submit() { result.value = JSON.stringify({ name: name.value.trim(), accepted: accepted.value, team: team.value }) }
</script>
<template><main><form @submit.prevent="submit"><label>姓名<input v-model.trim="name" /></label><label>团队<select v-model="team"><option value="">请选择</option><option value="dev">研发</option></select></label><label><input v-model="accepted" type="checkbox" />确认信息</label><button type="submit">预览</button></form><pre>{{ result }}</pre></main></template>
```

### 输入与可观察结果

填写、选择、勾选后预览 JSON，控件变化更新对应类型；没有外部提交。

提交生成当前快照，不把 Event 对象存状态。真实 API 仍校验 team 枚举和用户权限，预览不等于业务成功。

## 常见故障与边界

number 不是完整数值验证，静态 value 不能替代状态初始化。父子双向时改 prop 会破坏所有权，异步提交要处理重复和错误。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

增加必填与有限数字校验，空值不变零。测试 Enter、复选和无选择，失败保留输入并展示关联错误。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/forms.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[10 key：节点身份与状态复用](10-列表身份key.md)

下一课：[12 ref：值容器、解包与替换](../02-响应式与组件/12-ref.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
