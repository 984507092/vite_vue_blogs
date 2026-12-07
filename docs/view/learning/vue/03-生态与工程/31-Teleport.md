---
title: "Teleport：DOM 位置与组件关系"
description: "把浮层渲染到合适 DOM 位置，同时保留逻辑父子与可访问性。"
track: vue
stage: "03-生态与工程"
order: 31
date: 2026-12-04
sources:
  - https://vuejs.org/guide/built-ins/teleport.html
  - https://vuejs.org/guide/essentials/lifecycle.html
---

# Teleport：DOM 位置与组件关系

<MechanismDiagram id="vue-injection-component-tree" title="Vue注入：沿组件树找最近提供者" />

**读图：** 左列在组件祖先链上按同一个键寻找最近提供者，内层 provide 会遮蔽外层同键服务；找不到时才按接口决定默认值或明确失败。右列对比 DOM 放置：Teleport 改变渲染节点的位置，却不把组件改挂到另一个提供者下。provide普通值不会自动变成响应式，提供ref或reactive才保留对应追踪关系；所有权可通过readonly读值和动作接口表达，不能把注入当作保密与授权边界。

## 目标与前置

把浮层渲染到合适 DOM 位置，同时保留逻辑父子与可访问性。

前置：[30 异步组件：加载、失败与重试](30-异步组件.md)；能读 JavaScript 对象、数组与函数。

## 改变 DOM 放置，不改变组件树

模态框可能被祖先 overflow、定位和层叠上下文限制。Teleport 把模板子树放到指定 DOM 容器，逻辑上仍属于原组件，所以 props、事件和 provide/inject 关系不变。不要把它理解为创建第二个独立应用，也不要因为 DOM 移走就认为权限和状态所有权改变。

目标容器必须在合适时机存在，常用 body 或专用 overlay-root。多个 Teleport 到同目标按挂载顺序追加，层级需要统一设计，不用到处任意 z-index。disabled 可保留原位置，响应式切换仍要验证焦点与布局。SSR 目标和水合处理要按官方说明，不假定浏览器 body 在服务端存在。

Teleport 不自动提供完整模态行为。需要 aria-modal、对话角色、可访问标题、焦点进入与返回、Tab 限制、Escape 和背景交互处理。原生 dialog 或成熟组件库可减少遗漏；本课只展示位置机制，不能把几行浮层叫生产无障碍弹窗。滚动锁也要清理，多个浮层同时开时有计数策略。

## 样式与生命周期

scoped 选择器仍按生成属性生效，但依赖祖先 DOM 的样式可能失效，因为真实父节点改变。主题 CSS 变量若只在原容器定义，传送后可能无法继承，需要公共主题根或显式变量。组件卸载时子树移除，外部监听与滚动锁仍需清理。

测试可检查目标容器内容和关闭事件，真实焦点、屏幕阅读器与滚动需浏览器验收。避免在没有观察的情况下自动点确认，GUI 的风险不会因为浮层由 Vue 写就消失。

## 机制与设计

### 逻辑与物理

组件树决定依赖与事件，DOM 树决定样式继承与布局。两张树不同，排错要知道问题属于哪一层。

### 模态职责

传送只解决放置，焦点与交互隔离独立。高影响确认展示具体内容与目标，点击关闭和批准是不同事件。

## 完整最小示例

将提示区域传送到 body，并有明确关闭按钮。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_31.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { ref } from 'vue'
const open = ref(false)
</script>
<template><main><button @click="open = true">显示浮层机制</button><Teleport to="body"><section v-if="open" class="overlay" role="region" aria-label="教学浮层"><p>此区域在 body 下，仍读同一个 open。</p><button @click="open = false">关闭</button></section></Teleport></main></template>
<style scoped>.overlay { position: fixed; inset: 20% 15%; padding: 24px; background: white; border: 2px solid #456; z-index: 100; }</style>
```

### 输入与可观察结果

打开后 body 下出现区域，关闭移除；这不是完整模态对话框实现。

使用 region 明确避免冒充已实现焦点陷阱的 dialog。真正模态请实现或采用成熟无障碍模式。

## 常见故障与边界

目标不存在、主题变量继承丢失、祖先样式失效和滚动锁未清理。Teleport 不自动处理焦点和背景禁用。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

建专用 overlay-root，测试目标和关闭；再用原生 dialog 实现模态，记录焦点返回与 Escape，区分两种能力。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/built-ins/teleport.html)
- [官方参考 2](https://vuejs.org/guide/essentials/lifecycle.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[30 异步组件：加载、失败与重试](30-异步组件.md)

下一课：[32 KeepAlive：组件缓存与激活资源](32-KeepAlive.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
