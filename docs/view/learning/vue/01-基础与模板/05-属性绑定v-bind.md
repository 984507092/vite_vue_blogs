---
title: "v-bind：属性、布尔值与动态参数"
description: "用响应式值绑定属性，避免把字符串误当布尔或动态表达式。"
track: vue
stage: "01-基础与模板"
order: 5
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/template-syntax.html
---

# v-bind：属性、布尔值与动态参数

## 目标与前置

用响应式值绑定属性，避免把字符串误当布尔或动态表达式。

前置：[4 模板插值：表达式与文本边界](04-模板与插值.md)；能读 JavaScript 对象、数组与函数。

## 绑定的是表达式结果

普通 title="name" 是字面字符串，:title="name" 才读取变量。v-bind 的缩写冒号广泛用于属性、class、style 和组件 props。布尔属性依据真假控制，例如 disabled=false 应传布尔值，不是字符串 false。HTML 属性与 DOM property 的细节不同，优先使用框架公共绑定，不手工同时改两套状态。

绑定对象可以批量传属性，但不要把未经审查的外部对象全部展开到元素或组件。未知字段、事件处理器和敏感数据可能被意外透传。组件应明确 props，业务字段按白名单映射。动态参数允许改变属性名，名字本身也需可控，不把用户任意输入变成模板结构。

class 可用字符串、数组或对象表达状态，style 可绑定对象。它们仍只是显示，权限不能靠 disabled 或隐藏实现。按钮禁用改善交互，事件处理与 API 仍要检查条件；用户可在控制台改变 DOM。样式与安全职责不能混为一谈。

## 空值与更新

属性值 null 或 undefined 的行为取决于属性类型，避免用它们表达含糊业务状态。输入应初始化成明确类型，模板绑定在每次状态更新后由 Vue 同步。不要先 v-bind 再用外部库写同一属性，下一次渲染会覆盖外部变化。

链接和资源路径还有构建规则。模块导入资源参与哈希处理，public 资源按部署 base 引用；动态拼接路径可能无法被构建分析。属性绑定并不会验证 URL 协议或资源可达，外部地址需要业务检查，图片加载失败也需要可见兜底。

## 机制与设计

### 布尔绑定

布尔属性关注存在与否，组件布尔 props 还有类型转换规则。明确写 :disabled="condition"，不要传带引号的 false；模板类型检查有助发现错误。

### 透传边界

批量绑定适合自己构造的受控对象，外部 JSON 先挑允许字段。组件根节点不止一个时，attrs 需要明确位置，不要靠偶然透传。

## 完整最小示例

按钮随复选框禁用，class 与标题同步。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_05.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { ref } from 'vue'
const locked = ref(false)
const count = ref(0)
</script>
<template><main><label><input v-model="locked" type="checkbox" />锁定</label><button :disabled="locked" :title="locked ? '已锁定' : '可点击'" :class="{ locked }" @click="count++">计数 {{ count }}</button></main></template>
<style scoped>.locked { opacity: .5; }</style>
```

### 输入与可观察结果

勾选锁定后按钮 disabled，取消可继续计数，标题随状态变化。

同一个 locked 驱动行为与显示。真实敏感操作仍需事件层和服务端校验，disabled 本身不是权限。

## 常见故障与边界

disabled="false" 仍可能被当存在的布尔属性。任意对象展开可能泄露字段，动态资源路径未必参与打包。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

绑定 aria-pressed 与错误提示，测试 true、false 和空值。为外部链接只允许 http/https，说明 URL 校验和模板绑定的区别。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/template-syntax.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[4 模板插值：表达式与文本边界](04-模板与插值.md)

下一课：[6 事件处理与修饰符](06-事件与修饰符.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
