---
title: "KeepAlive：组件缓存与激活资源"
description: "理解缓存实例、激活停用与容量，避免隐藏页面继续耗资源。"
track: vue
stage: "03-生态与工程"
order: 32
date: 2026-12-04
sources:
  - https://vuejs.org/guide/built-ins/keep-alive.html
  - https://vuejs.org/guide/essentials/lifecycle.html
---

# KeepAlive：组件缓存与激活资源

<MechanismDiagram id="vue-component-effect-resource-scope" title="组件、effect作用域与活动资源" />

**读图：** 左列是通常组件生命周期：setup 建立状态与同步创建的响应式副作用，挂载后取得DOM资源，最终卸载时停止组件管理的副作用并清理外部资源。右列是 KeepAlive 的额外分支：停用保留实例，不能当作卸载，轮询和订阅可能需要主动暂停；再次激活时恢复，但要避免重复登记。手动 effectScope、异步创建的 watcher及外部库监听不应无条件假定都由组件自动管理。

## 目标与前置

理解缓存实例、激活停用与容量，避免隐藏页面继续耗资源。

前置：[31 Teleport：DOM 位置与组件关系](31-Teleport.md)；能读 JavaScript 对象、数组与函数。

## 缓存的是组件实例状态

动态组件切换通常卸载旧实例，KeepAlive 可保留非活动实例，下次激活恢复局部状态。它不是数据持久化，刷新后缓存消失，也不是所有 DOM 永远可见。适合多页签或需要保留输入的页面，但缓存有内存和资源成本，不能无上限包住所有页面。

include、exclude 根据组件名称匹配，max 控制缓存容量并淘汰较久未用实例。key 影响身份，同一组件不同 key 可生成多个缓存。路由参数每次都当 key 可能迅速增长，是否保留每个对象编辑状态要业务决定。不要为修复状态问题随意改 key，先确定希望复用还是重建。

activated、deactivated 管激活周期，unmounted 管最终销毁。停用不等卸载，轮询、订阅和媒体需要按活动状态暂停，最终还清理。只在 onUnmounted 清理的页面可能隐藏后仍请求；同时在激活重复添加监听也会叠加，资源建立撤销要对称。

## 缓存与数据时效

保留表单输入不代表服务端数据仍新鲜。重新激活可按版本或时限刷新，但别无条件覆盖未保存草稿。权限撤销、退出登录和项目切换需要清理相关缓存，不能用户降级后仍看到旧敏感内容。KeepAlive 只管实例，不提供授权失效策略。

测试应切换后检查局部状态、激活次数、资源数量和淘汰。构建编译无法证明缓存行为，组件测试或浏览器实际操作更可靠。下面同文件两个命名组件，便于独立运行。

## 机制与设计

### 实例身份

type 与 key 决定缓存对象，名称用于过滤。业务 ID 可作为有意隔离，但过多 ID 带容量问题；max 不是服务端数据缓存期限。

### 活动资源

激活时启动、停用时暂停、卸载时最终释放。清理应可重复，避免组件首次挂载和激活钩子重复建立同一资源。

## 完整最小示例

切换两个计数组件，返回时保留各自计数。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_32.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
function counter(name: string) { return defineComponent({ name, setup() { const count = ref(0); return () => h('button', { onClick: () => count.value++ }, name + ': ' + count.value) } }) }
const First = counter('FirstCounter')
const Second = counter('SecondCounter')
const first = ref(true)
</script>
<template><main><button @click="first = !first">切换</button><KeepAlive :max="2"><component :is="first ? First : Second" /></KeepAlive></main></template>
```

### 输入与可观察结果

各自增加后切换回来数值保留；刷新不保留。

组件定义在父 setup 中创建一次绑定，切换只变选择，不在每次渲染生成新类型。真实路由缓存还要处理权限和数据更新。

## 常见故障与边界

停用资源未暂停、key 无限增长、名称过滤不匹配、退出仍缓存敏感页。缓存不是持久化或新鲜度保证。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

加激活停用日志与计时器，确保隐藏不增长；max 改一观察淘汰。设计退出登录时缓存清理，未保存草稿与刷新冲突有明确策略。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/built-ins/keep-alive.html)
- [官方参考 2](https://vuejs.org/guide/essentials/lifecycle.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[31 Teleport：DOM 位置与组件关系](31-Teleport.md)

下一课：[33 Suspense：异步依赖的等待边界](33-Suspense.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
