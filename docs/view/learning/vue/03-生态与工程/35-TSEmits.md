---
title: "TypeScript Emits：事件名与参数元组"
description: "约束组件事件载荷，让父子契约在重构时可检查。"
track: vue
stage: "03-生态与工程"
order: 35
date: 2026-12-04
sources:
  - https://vuejs.org/guide/typescript/composition-api.html
  - https://vuejs.org/guide/components/events.html
---

# TypeScript Emits：事件名与参数元组

<MechanismDiagram id="vue-model-state-ownership" title="v-model：语法双向，数据所有权仍明确" />

**读图：** 左侧父级持有权威状态，将当前值通过 prop 传给子组件；右侧子组件读取并展示，在输入时发出约定的 update 事件。父级接到事件后校验与赋值，下一次渲染再把新值传下来。原生输入的指令实现还处理具体 DOM 事件、组合输入与值同步，不能把任意自定义组件当成天然支持 v-model。defineModel 是这份协议的便捷表达，不会取消服务端校验或让每个对象都深度不可变。

## 目标与前置

约束组件事件载荷，让父子契约在重构时可检查。

前置：[34 TypeScript Props：必填、默认值与联合类型](34-TSProps.md)；能读 JavaScript 对象、数组与函数。

## 事件也是公共 API

defineEmits 类型声明将事件名和载荷关联，例如 select 的 ID 字符串、submit 的表单对象。写错事件名、漏参数或传错类型时，类型检查提前发现。事件含义还需文档：submit 是请求提交还是已成功，cancel 是否清理草稿。类型正确不能补足语义含糊。

现代元组形式简洁表达多事件，也可调用签名形式。事件对象最好是最小业务快照，避免直接暴露内部 reactive 对象或 DOM Event。父级监听接同一类型，异步处理失败通过明确 props 或状态反馈，不把 emit 返回值当父保存结果。组件事件是通知机制，不是 RPC Promise。

运行时校验和类型形式按需求选择，不能同时混写相互矛盾。类型在构建后不存在，外部输入仍要校验。组件 emit 一个合法 ID 不证明用户有权限操作该对象，服务端与领域层继续核对。载荷越敏感越应减少字段，不因为方便把整条账户对象传到所有祖先。

## 双向模型契约

update:modelValue 常用于受控输入，事件参数类型与 modelValue 一致。defineModel 可简化，但父不传与子默认值可能不同步，需要明确源。多 model 对应多个受控字段，不要再额外用 watch 双写。对复杂草稿，submit 一次快照通常比每字段双向更清楚。

测试检查事件次数和载荷，不只模板文字；取消、无效输入和 pending 时不应乱发。公共事件改名是破坏性变化，应同步使用处和文档。没有真实父组件时，根 emit 无监听是允许的，但不能据此判断提交成功。

## 机制与设计

### 类型关联

每个事件有独立参数元组，避免一个万能 event:string,payload:any。稳定类型让重构可发现调用者，不降低为 any 只为构建通过。

### 结果反馈

emit 表达意图，真实保存由父或服务完成。成功与失败回传用明确状态，避免子先显示已保存导致用户误解。

## 完整最小示例

按钮发 typed select，并在本地显示已发意图。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_35.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { ref } from 'vue'
const emit = defineEmits<{ select: [id: string]; cancel: [] }>()
const last = ref('')
function choose() { emit('select', 'item-a'); last.value = '已发出选择意图，是否接受由父决定' }
</script>
<template><main><button @click="choose">选择</button><button @click="emit('cancel')">取消</button><p>{{ last }}</p></main></template>
```

### 输入与可观察结果

点击产生 select(item-a)，本地提示只说意图，不声称业务保存。

根组件没有父监听仍可编译，真实测试应 mount 并检查 emitted。工作台 DynamicForm 有真实事件测试。

## 常见故障与边界

emit 返回值不是异步业务结果，any 丢契约，直接传内部对象会耦合。类型不验证真实账户权限。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

给表单 submit 定义类型并测试 invalid 不发事件、valid 发快照。父异步失败后显示错误，不能把点击次数当成功次数。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/typescript/composition-api.html)
- [官方参考 2](https://vuejs.org/guide/components/events.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[34 TypeScript Props：必填、默认值与联合类型](34-TSProps.md)

下一课：[36 自定义指令：DOM 行为与清理](36-自定义指令.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
