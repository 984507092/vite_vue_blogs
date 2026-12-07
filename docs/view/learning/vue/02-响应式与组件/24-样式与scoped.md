---
title: "样式：scoped、动态 class 与 CSS 变量"
description: "理解选择器改写和主题继承，避免全局污染与脆弱穿透。"
track: vue
stage: "02-响应式与组件"
order: 24
date: 2026-12-04
sources:
  - https://vuejs.org/api/sfc-css-features.html
  - https://vuejs.org/guide/essentials/template-syntax.html
---

# 样式：scoped、动态 class 与 CSS 变量

<MechanismDiagram id="engineering-css-processing-chain" title="CSS处理链：语法转换与页面应用" />

**读图：** 左列给出可选样式转换步骤，只有项目需要并配置时才执行相应环节；纯CSS不必先经过预处理器。右列将结果交给开发注入或生产资源输出，并在实际浏览器检查层叠与资源请求。箭头表示输入输出关系，不保证每个构建器固定采用相同插件顺序；多次转换还需持续组合Source Map。

## 目标与前置

理解选择器改写和主题继承，避免全局污染与脆弱穿透。

前置：[23 Slots：内容分发、作用域与渲染职责](23-Slots插槽.md)；能读 JavaScript 对象、数组与函数。

## scoped 不是 Shadow DOM

SFC scoped 样式通过属性选择器限制匹配范围，帮助组件避免全局污染，但仍遵循 CSS 层叠、继承和根节点规则。父样式可影响子根布局，字体颜色可能继承，不能认为有 scoped 就绝对隔离。理解生成选择器比到处加 important 更可靠。

动态 class 可用对象表达状态，数组组合基础与条件类；动态 style 适合真正由数据计算的少量样式。大量主题值用 CSS 变量，通过根容器或组件公开变量传递。业务状态与视觉样式分离，disabled 颜色不能替代可访问属性，错误提示也不能只靠红色。

deep 用于需要影响子内部的受控扩展点，但依赖第三方内部 DOM 类名会随升级破坏。优先使用组件公开主题 token、class 或 props。全局选择器应有明确范围，不在组件中无前缀覆盖所有 button、table 或第三方类。组件库封装尤其要避免一处修复影响全站。

## 响应式与布局

窄屏适配依赖布局规则，不是只缩小字体。Grid 和 Flex 子项需要允许收缩，长文本有换行策略，滚动容器有明确边界。媒体查询按内容需要选择断点，别以某台手机宽度作为唯一标准。测试长标题、空态和大数值，防固定演示数据掩盖溢出。

样式也有可访问与性能边界。焦点可见、对比度、点击目标和减少动画偏好应考虑；频繁变化优先便宜属性，不盲目给所有元素加 GPU 层。主题切换是公开设计系统接口，后续高级课独立讲。

## 机制与设计

### 选择器边界

scoped 通过属性改写，深层后代选择器仍可能成本高与耦合。类名表达语义，避免用 DOM 层级当唯一定位。

### 主题变量

CSS 变量自然继承，适合颜色和间距 token。不要让任意用户字符串进入 style 文本，数值需范围与单位；主题值仍要检查可读性。

## 完整最小示例

切换主题变量与状态 class，保持焦点可见。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_24.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { ref } from 'vue'
const dark = ref(false)
</script>
<template><section class="card" :class="{ dark }"><h2>局部主题</h2><button @click="dark = !dark">切换</button></section></template>
<style scoped>
.card { --surface: #fff; --ink: #18314d; background: var(--surface); color: var(--ink); padding: 24px; }
.dark { --surface: #18314d; --ink: #fff; }
button { color: inherit; background: transparent; padding: 10px; border: 1px solid currentColor; }
button:focus-visible { outline: 3px solid #dc8a2d; outline-offset: 3px; }
</style>
```

### 输入与可观察结果

主题只在此 card 范围切换，按钮保留可见焦点。实际对比与键盘需浏览器验收。

状态只控制 class，视觉 token 由 CSS 管理。这样避免每次脚本拼一大串内联样式，组件公开变量也更好扩展。

## 常见故障与边界

scoped 不等绝对隔离，deep 绑定内部结构，全局覆盖污染其他页。固定宽度和不换行文本容易溢出，编译无法证明布局。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

加入窄屏 Grid 与超长标题，检查无页面横向溢出。为第三方组件优先使用公开主题入口，记录不得不 deep 的版本依赖。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/api/sfc-css-features.html)
- [官方参考 2](https://vuejs.org/guide/essentials/template-syntax.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[23 Slots：内容分发、作用域与渲染职责](23-Slots插槽.md)

下一课：[25 Composables：可复用状态逻辑与清理](25-Composables.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
