---
title: "Suspense：异步依赖的等待边界"
description: "理解异步 setup 与 fallback，明确实验性 API 和错误处理范围。"
track: vue
stage: "03-生态与工程"
order: 33
date: 2026-12-04
sources:
  - https://vuejs.org/guide/built-ins/suspense.html
  - https://vuejs.org/guide/components/async.html
---

# Suspense：异步依赖的等待边界

<MechanismDiagram id="vue-async-component-suspense-boundary" title="Vue异步依赖：加载包装器与Suspense" />

**读图：** 左列通过 defineAsyncComponent 的加载器在需要渲染时请求组件模块，其等待、超时和错误展示按该包装器及外层配置处理。右列的 Suspense 追踪所属子树支持的异步依赖，在等待期间呈现适用的fallback，依赖就绪后再切换实际内容。Suspense不是捕获任意Promise或任意网络请求的通用机制；普通挂载后请求不会因为外包一个边界就自动接入。它的公共状态和组合行为仍需按Vue版本核验，不提供自动权限、去重或取消。

## 目标与前置

理解异步 setup 与 fallback，明确实验性 API 和错误处理范围。

前置：[32 KeepAlive：组件缓存与激活资源](32-KeepAlive.md)；能读 JavaScript 对象、数组与函数。

## 统一等待一个子树的异步依赖

Suspense 协调子树中的异步 setup 和可挂起异步组件，准备好前显示 fallback。它不是通用请求库，也不会自动捕获所有 Promise，更不会替每个 API 管错误与取消。官方仍将其标为实验性特性，使用前核对当前版本与团队接受度，公共产品不要依赖未经评估的未来行为。

script setup 顶层 await 会变成异步 setup，需要相应边界。默认插槽提供主内容，fallback 提供等待内容。嵌套边界和重新进入 pending 的细节影响体验，别以为每次深层 ref 请求都重新显示 fallback。业务请求仍维护自己的状态，必要时明确 loading/error/empty，而不是一股脑交 Suspense。

错误并不由 fallback 自动表示。异步依赖失败要通过错误捕获、组件错误态或请求状态处理，fallback 是等待界面，不是失败界面。超时也不等取消远端工作，组件卸载要防晚到写回。对于简单请求，显式状态通常比引入挂起语义更直观。

## 与路由和缓存组合

RouterView、Transition、KeepAlive 与 Suspense 的嵌套顺序有具体意义，按官方示例与目标行为测试，不要复制不理解的包裹。缓存页面重新激活不一定重新等待，路由懒加载和 async setup 也不是同一阶段。动画完成、数据完成和组件挂载分别观察。

下面同文件异步组件用短延迟模拟依赖，fallback 只演示等待。它不进行网络请求，也不验证实验性 API 在未来版本不变。实际项目选用前测试失败、导航离开和重复进入。

## 机制与设计

### 挂起范围

只有被框架识别的异步依赖参与等待。普通事件里发 Promise 不自动挂起整个页面，仍需自身 pending 状态。

### 等待与错误

fallback 表示未就绪，错误要独立可见。不能无限显示加载掩盖拒绝，测试必须包含依赖失败和取消。

## 完整最小示例

异步 setup 返回渲染函数，Suspense 提供等待文本。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_33.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { defineComponent, h } from 'vue'
const AsyncPanel = defineComponent({ async setup() { await new Promise(resolve => setTimeout(resolve, 30)); return () => h('p', '异步依赖已准备好') } })
</script>
<template><main><Suspense><AsyncPanel /><template #fallback><p>等待异步依赖</p></template></Suspense></main></template>
```

### 输入与可观察结果

先等待后主内容；开发环境可能提示 Suspense 实验性。

延迟模拟框架可识别的 async setup，不代表真实网络性能。完整错误边界应放父级并提供可恢复信息。

## 常见故障与边界

把 fallback 当错误态、认为所有 Promise 都被管理、忽略实验性与嵌套顺序。简单请求用显式状态往往更稳。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

让异步 setup 拒绝，父用错误捕获展示失败；导航离开后不残留资源。比较显式 loading 与 Suspense，写清选择理由。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/built-ins/suspense.html)
- [官方参考 2](https://vuejs.org/guide/components/async.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[32 KeepAlive：组件缓存与激活资源](32-KeepAlive.md)

下一课：[34 TypeScript Props：必填、默认值与联合类型](34-TSProps.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
