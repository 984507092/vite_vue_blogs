---
title: "provide 与 inject：依赖注入和所有权"
description: "在深层组件传递受控依赖，避免无限 props 与隐式全局可写状态。"
track: vue
stage: "02-响应式与组件"
order: 26
date: 2026-12-04
sources:
  - https://vuejs.org/guide/components/provide-inject.html
  - https://vuejs.org/guide/typescript/composition-api.html
---

# provide 与 inject：依赖注入和所有权

<MechanismDiagram id="vue-injection-component-tree" title="Vue注入：沿组件树找最近提供者" />

**读图：** 左列在组件祖先链上按同一个键寻找最近提供者，内层 provide 会遮蔽外层同键服务；找不到时才按接口决定默认值或明确失败。右列对比 DOM 放置：Teleport 改变渲染节点的位置，却不把组件改挂到另一个提供者下。provide普通值不会自动变成响应式，提供ref或reactive才保留对应追踪关系；所有权可通过readonly读值和动作接口表达，不能把注入当作保密与授权边界。

## 目标与前置

在深层组件传递受控依赖，避免无限 props 与隐式全局可写状态。

前置：[25 Composables：可复用状态逻辑与清理](25-Composables.md)；能读 JavaScript 对象、数组与函数。

## 依赖沿组件树提供

provide 由祖先提供值，inject 由后代按键查找最近提供者，适合主题、表单上下文和局部服务。它不是任意跨应用全局变量，也不自动让普通值响应式；提供 ref 或 reactive 才保留更新。最近提供者可覆盖，因此接口应清楚，避免深层组件意外拿到另一个同名依赖。

字符串键容易冲突，TypeScript 可用 Symbol 与 InjectionKey 关联类型。inject 可能未找到，必须明确默认或报错。关键服务不应静默返回假实现，让页面看似正常；可选主题可给合理默认。默认工厂用于避免不必要创建，具体重载按 API 使用。

状态拥有者保留修改，提供 readonly 状态和动作，后代通过动作表达意图。这样能维护表单校验、主题切换等不变量，而不是每个后代直接写对象。注入减少 props drilling，但也让依赖不在组件标签上可见，文档与测试需要说明必须的 provider。

## 范围与测试

应用级 app.provide 适合全应用服务，组件级适合局部范围；SSR 每请求实例隔离。不要把用户状态放模块单例再全局 provide，可能跨请求污染。依赖服务也需资源清理，provider 卸载时后代一起结束，但外部连接不自动被浏览器回收。

组件测试可用 global.provide 注入夹具，检查缺 provider 与只读约束。注入不是安全边界，子组件代码若拿到源或外部接口仍可能越权；权限属于服务层。使用注入为可维护性，不是隐藏敏感数据。

## 机制与设计

### 键与类型

Symbol 降低冲突，InjectionKey 提供类型关联。类型不验证运行时服务，外部配置仍需检查；共享 key 文件应稳定，不能每次调用新 Symbol。

### 修改集中

provider 暴露动作而非任意写能力，便于日志、验证和测试。注入接口越小，组件越容易独立理解和复用。

## 完整最小示例

同文件父提供只读计数与动作，子注入使用。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_26.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { defineComponent, h, inject, provide, readonly, ref } from 'vue'
import type { InjectionKey, Ref } from 'vue'
const key: InjectionKey<{ count: Readonly<Ref<number>>; increment: () => void }> = Symbol('counter')
const count = ref(0)
provide(key, { count: readonly(count), increment: () => count.value++ })
const Child = defineComponent({ setup() { const service = inject(key); if (!service) throw new Error('缺少计数服务'); return () => h('button', { onClick: service.increment }, '深层计数 ' + service.count.value) } })
</script>
<template><Child /></template>
```

### 输入与可观察结果

子按钮读注入状态，点击通过提供者动作增加。

key 在模块内共享给父子，provider 通过 readonly 控制接口。示例子是直接后代，嵌套多层仍按树查找。

## 常见故障与边界

普通值不自动响应，字符串键冲突、缺 provider 静默、全局单例跨请求共享都常见。注入不隐藏秘密也不替代权限。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

增加第二个局部 provider 覆盖，测试最近提供者。编写缺 provider 的组件测试，关键服务明确失败，主题类可选服务使用合理默认。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/components/provide-inject.html)
- [官方参考 2](https://vuejs.org/guide/typescript/composition-api.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[25 Composables：可复用状态逻辑与清理](25-Composables.md)

下一课：[27 Vue Router：路由记录、参数与导航](../03-生态与工程/27-VueRouter.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
