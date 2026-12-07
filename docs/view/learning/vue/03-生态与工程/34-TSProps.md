---
title: "TypeScript Props：必填、默认值与联合类型"
description: "给组件输入建立静态契约，区分类型检查和外部数据验证。"
track: vue
stage: "03-生态与工程"
order: 34
date: 2026-12-04
sources:
  - https://vuejs.org/guide/typescript/composition-api.html
  - https://vuejs.org/guide/components/props.html
---

# TypeScript Props：必填、默认值与联合类型

<MechanismDiagram id="vue-model-state-ownership" title="v-model：语法双向，数据所有权仍明确" />

**读图：** 左侧父级持有权威状态，将当前值通过 prop 传给子组件；右侧子组件读取并展示，在输入时发出约定的 update 事件。父级接到事件后校验与赋值，下一次渲染再把新值传下来。原生输入的指令实现还处理具体 DOM 事件、组合输入与值同步，不能把任意自定义组件当成天然支持 v-model。defineModel 是这份协议的便捷表达，不会取消服务端校验或让每个对象都深度不可变。

## 目标与前置

给组件输入建立静态契约，区分类型检查和外部数据验证。

前置：[33 Suspense：异步依赖的等待边界](33-Suspense.md)；能读 JavaScript 对象、数组与函数。

## 类型让组件接口可见

defineProps 的类型形式表达必填与可选字段，编辑器能在父组件使用时提示。它是编译宏，类型会被编译器分析生成部分运行时声明，但不是完整 JSON 校验器。后端返回 unknown 时仍要解析验证，再传组件；不能用 as Props 将错误数据假装正确。

可选字段需要明确默认。withDefaults 或对应版本支持的响应式解构默认值可用，但对象数组默认值和共享引用要理解。课程以显式 props 读取保证行为清楚。字符串、布尔和数值不要混传，尤其 title="42" 与 :title="42" 类型不同；Vue 模板类型检查由 vue-tsc 完成，Vite 转译不替代。

联合类型可以表达互斥模式，例如只读和可编辑，但复杂条件类型不一定能被宏静态分析全部转换。不要把组件接口做成类型体操竞赛，适量泛型和明确字段更可维护。跨文件导入类型使用 import type，避免运行时导入不存在的类型符号。

## 开发诊断与业务事实

类型检查发现缺字段和错误传参，但不知道某个 ID 是否属于当前用户，也不知道文本是否支持结论。权限、长度和外部格式仍运行时验证。组件边界可提供错误态，不用默认空字符串掩盖必填数据。生产压缩可能移除开发警告，不能依赖警告执行安全策略。

测试包括合法、缺省和错误外部数据。静态错误用类型检查验证，运行时错误用真实解析测试；不要为了让构建绿把严格配置关掉。公共组件接口变更同步调用者，保留旧版迁移记录而非静默改字段。

## 机制与设计

### 必填与默认

可选表示调用者可省略，不代表内部可无条件使用。默认值让内部确定，但不该为业务关键字段伪造值；缺真实 ID 应显示错误。

### 宏的范围

宏参数受编译分析限制，不能引用稍后运行局部变量。类型描述和运行值分别考虑，复杂校验放函数，不塞进类型断言。

## 完整最小示例

带默认值的类型 props，作为根运行也有完整显示。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_34.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
const props = withDefaults(defineProps<{ title?: string; count?: number; mode?: 'view' | 'edit' }>(), { title: '教学卡片', count: 0, mode: 'view' })
</script>
<template><section><h2>{{ props.title }}</h2><p>{{ props.count }} · {{ props.mode }}</p></section></template>
```

### 输入与可观察结果

无父参数时显示默认标题、零和 view；传其他 mode 会被静态检查拒绝。

默认适合演示文案和计数，不为权限或资源身份造假。实际传外部数据先验证再渲染。

## 常见故障与边界

as 断言掩盖 unknown、Vite 转译当类型检查、复杂宏类型超能力。默认值不能取代必需业务数据。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

建一个判别联合输入，错误组合在 vue-tsc 报错。为外部 unknown 写解析函数，类型检查与运行验证分别记录。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/typescript/composition-api.html)
- [官方参考 2](https://vuejs.org/guide/components/props.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[33 Suspense：异步依赖的等待边界](33-Suspense.md)

下一课：[35 TypeScript Emits：事件名与参数元组](35-TSEmits.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
