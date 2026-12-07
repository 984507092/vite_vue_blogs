---
title: "Emits：组件事件与载荷契约"
description: "通过声明事件传递意图，避免父子状态隐式双写和事件透传混乱。"
track: vue
stage: "02-响应式与组件"
order: 22
date: 2026-12-04
sources:
  - https://vuejs.org/guide/components/events.html
  - https://vuejs.org/guide/typescript/composition-api.html
---

# Emits：组件事件与载荷契约

<MechanismDiagram id="vue-model-state-ownership" title="v-model：语法双向，数据所有权仍明确" />

**读图：** 左侧父级持有权威状态，将当前值通过 prop 传给子组件；右侧子组件读取并展示，在输入时发出约定的 update 事件。父级接到事件后校验与赋值，下一次渲染再把新值传下来。原生输入的指令实现还处理具体 DOM 事件、组合输入与值同步，不能把任意自定义组件当成天然支持 v-model。defineModel 是这份协议的便捷表达，不会取消服务端校验或让每个对象都深度不可变。

## 目标与前置

通过声明事件传递意图，避免父子状态隐式双写和事件透传混乱。

前置：[21 Props：单向数据流与本地草稿](21-Props.md)；能读 JavaScript 对象、数组与函数。

## 子组件报告发生了什么

组件事件让子组件向父级表达意图，例如 select、submit 或 update:modelValue。它不是全局事件总线，不会像 DOM 冒泡自动穿过所有祖先。父级在使用处监听，再决定是否更新状态或请求 API；子组件不应为通用交互偷偷发外部请求。事件名、载荷和触发时机组成公开接口。

defineEmits 或 emits 选项声明事件，TypeScript 可检查调用参数；运行时校验可给开发诊断，但业务输入仍需真正验证。未声明同名原生事件可能透传到根节点，导致处理来源混乱或重复。清楚声明组件事件，别让父级猜 @click 到底是 DOM 还是子业务动作。

载荷尽量是业务数据而非原始 Event。传 ID、值或表单快照，避免父级依赖子内部 DOM。对象是否可变也要说明，提交快照可复制必要字段；不要把响应式内部对象随意交父级修改。稳定结构便于测试和未来重构子模板。

## 受控更新

组件 v-model 本质是值 prop 与更新事件，defineModel 只是更简洁接口，仍有所有权与默认值问题。父级不响应事件，子受控值就不变，这是契约而非故障。若子也存一份并同时改，可能短暂与父不一致；需要本地草稿就明确提交机制。

异步父处理失败时，子应有 pending、error 等受控输入或插槽，不自行假定保存成功。一次点击发一次意图，防重复和幂等在业务层处理。事件测试断言名称、载荷与次数，不只检查按钮文字。

## 机制与设计

### 声明与透传

声明让框架区分组件事件和 attrs。根节点数量与 inheritAttrs 影响原生监听位置，封装组件要主动设计，不靠偶然行为。

### 意图与结果

submit 表示请求提交，不等于已保存。父级真实成功后再反馈，避免子先显示成功而 API 失败。

## 完整最小示例

同文件子组件发 choose，父级接收 ID。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_22.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
const Choice = defineComponent({ emits: { choose: (id: string) => typeof id === 'string' }, setup(_, { emit }) { return () => h('button', { onClick: () => emit('choose', 'item-a') }, '选择条目') } })
const selected = ref('')
</script>
<template><main><Choice @choose="selected = $event" /><p>选择：{{ selected || '无' }}</p></main></template>
```

### 输入与可观察结果

点击后父级 selected 为 item-a，事件只报告 ID。

子不直接改父状态，父可拒绝或验证 ID。运行时事件校验不是授权，后端仍检查资源是否属于用户。

## 常见故障与边界

自定义事件不自动冒泡，未声明事件可能透传，传 DOM Event 耦合内部结构。把 submit 当成功会造成错误反馈。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

写带类型的 submit 事件，父验证后才更新结果。测试非法载荷、重复点击与父拒绝，组件本身不擅自改变受控值。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/components/events.html)
- [官方参考 2](https://vuejs.org/guide/typescript/composition-api.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[21 Props：单向数据流与本地草稿](21-Props.md)

下一课：[23 Slots：内容分发、作用域与渲染职责](23-Slots插槽.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
