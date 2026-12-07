---
title: "单文件组件 SFC 与 script setup"
description: "理解模板、脚本与样式的编译边界，正确组织组件模块和实例状态。"
track: vue
stage: "01-基础与模板"
order: 3
date: 2026-12-04
sources:
  - https://vuejs.org/guide/scaling-up/sfc.html
  - https://vuejs.org/guide/typescript/composition-api.html
---

# 单文件组件 SFC 与 script setup

<MechanismDiagram id="vue-sfc-compiler-runtime-contract" title="SFC编译信息如何帮助运行时更新" />

**读图：** 左列是构建阶段：SFC 分块后，脚本宏与模板分别进入相应转换；模板 AST 经过节点转换再生成 render 代码，适用时附带静态提升、patch flag 或动态节点信息。右列是执行阶段：组件 setup 建立实例绑定，render 产生 VNode，patch 消费编译信息缩小需要检查的范围。优化标记不是所有输入都存在的普遍保证；运行时编译或手写 render 也必须走适用的路径。

## 目标与前置

理解模板、脚本与样式的编译边界，正确组织组件模块和实例状态。

前置：[2 使用 Vite 创建 Vue 与 TypeScript 项目](02-Vite创建项目.md)；能读 JavaScript 对象、数组与函数。

## 三块内容编译成一个组件

SFC 以 .vue 文件组织 template、script 和 style。它是源文件格式，构建插件将这些块转成浏览器模块，并为模板生成渲染函数。template 并不是原样插到 HTML，script setup 也不是普通脚本全局执行。理解编译边界后，才能判断某个变量属于模块还是每个组件实例。

script setup 顶层声明可以在模板使用，导入组件无需再写 components 注册。顶层代码通常作为每个实例 setup 运行，因此两个组件实例各有自己的 ref；普通模块作用域变量则会被多个实例共享，SSR 下尤其要避免用户状态泄漏。需要共享状态时显式设计 store，而非顺手把响应式对象放模块顶层。

编译宏 defineProps、defineEmits 等不是普通运行时函数，不需要从 vue 导入；它们有作用域和静态分析限制。TypeScript 类型帮助开发时检查，运行时外部 JSON 仍需验证。不要在宏参数中引用只在 setup 执行后才存在的局部值，编译器无法按你期望提升。

## 组件文件也是模块

文件名和目录表达职责，导入路径大小写与真实文件一致，Windows 可运行但 Linux 大小写敏感可能失败。样式 scoped 改写选择器，不是 Shadow DOM；样式穿透与全局主题后续独立讲。多个根节点允许存在，但属性透传可能需要明确接收，不能假定所有 class 自动落到正确元素。

组件复用应保留清楚接口。不要把一个页面几千行脚本简单拆成没有输入输出的小文件；先定义状态所有权、事件与插槽。模板可读性优先，复杂计算放 computed 或函数。外部 DOM 库在 mounted 初始化、unmounted 清理，不能在模块导入时假设 document 一定存在。

下面使用同一个组件的局部 ref 与样式。把它放两个位置会得到独立计数；若希望共享，应使用明确 store。这个简单现象能帮助区分实例状态与模块单例，也是后续 SSR 和 composable 设计的重要前置。

## 机制与设计

### 实例执行

setup 为每个实例建立状态，模块导入通常只执行一次。把用户相关状态放单例会跨实例共享，服务端更可能跨请求污染，不能以浏览器演示正常判断安全。

### 模板作用域

模板可访问 setup 暴露绑定，不能访问任意外部变量。插值用于文本，表达式不写完整语句；复杂分支提取脚本，让编译错误位置更清楚。

## 完整最小示例

完整 SFC 展示局部状态、派生文本和 scoped 样式。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_03.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
const count = ref(0)
const label = computed(() => '本实例：' + count.value)
</script>
<template><section class="card"><h2>{{ label }}</h2><button @click="count++">增加</button></section></template>
<style scoped>.card { padding: 16px; border: 1px solid #bcc; }</style>
```

### 输入与可观察结果

初始本实例零，点击增加；card 样式作用于该组件匹配元素。

computed 自动追踪 count，模板解包。style scoped 不阻止所有外部影响，继承属性和根节点样式仍需理解，不把它当绝对隔离。

## 常见故障与边界

把 .vue 当普通 JS 直接 node 执行会失败；宏不需运行时导入，模块单例不等局部实例。导入路径大小写与组件接口需在构建目标验证。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

将此组件在父页面放两次，验证计数独立；再把 ref 提到共享模块比较行为。解释为什么 SSR 不能随意共享用户状态。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/scaling-up/sfc.html)
- [官方参考 2](https://vuejs.org/guide/typescript/composition-api.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[2 使用 Vite 创建 Vue 与 TypeScript 项目](02-Vite创建项目.md)

下一课：[4 模板插值：表达式与文本边界](04-模板与插值.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
