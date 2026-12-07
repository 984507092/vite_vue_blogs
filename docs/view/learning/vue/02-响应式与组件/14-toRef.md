---
title: "toRef：一个属性的持续连接"
description: "用 toRef 保持单个属性引用，区分连接、拷贝与只读 getter。"
track: vue
stage: "02-响应式与组件"
order: 14
date: 2026-12-04
sources:
  - https://vuejs.org/api/reactivity-utilities.html
  - https://vuejs.org/guide/components/props.html
---

# toRef：一个属性的持续连接

<MechanismDiagram id="vue-ref-property-link" title="ref、属性ref与解构快照" />

**读图：** 左侧普通解构在当时读取对象属性，得到一个局部绑定；若值是原始值，它不会因为源属性后来被替换而自动同步。右侧 toRef/toRefs 建立属性访问关系，通过 .value 继续读写源对象的对应键；这是连接，不是深拷贝。独立 ref 自己持有可追踪的 value，模板解包则按 Vue 语境的规则发生，不能推成所有数组、Map或普通 JavaScript都自动解包。

## 目标与前置

用 toRef 保持单个属性引用，区分连接、拷贝与只读 getter。

前置：[13 reactive：代理对象与状态所有权](13-reactive.md)；能读 JavaScript 对象、数组与函数。

## 把属性变成可传递引用

toRef 对对象属性建立 ref 连接，读取 .value 读取当前属性，赋值写回属性。它不是把值复制进独立 ref，因此适合把 reactive 某个字段传给 composable，同时保留来源。ref(state.name) 则创建当前值的新容器，之后双方不自动同步。名字接近但语义完全不同。

属性可能不存在时也可建立连接，之后新增仍可读取。toRefs 只遍历当前可枚举属性，二者适用范围不同。现代 Vue 还支持将值、ref 或 getter 归一化的 toRef 用法，getter 形式得到只读读取；按公共文档和项目版本核对，别把所有形式都当可写。

props 本身受单向约束，对 props 建 toRef 不会让它合法可写。需要子组件修改时发事件或 defineModel 契约，不能通过 .value 绕过只读。composable 接受 ref 要说明是否会写，读取型接口接受 getter 通常更灵活，也减少状态所有权混乱。

## 依赖关系保持在哪里

连接让调用方始终通过原对象当前属性读取，所以属性整体替换后仍跟随；如果传的是旧嵌套对象引用，替换后不会跟随。这一差异在请求结果更新与路由参数变化时很重要。设计函数参数时明确值快照、持续 ref 或 getter，避免内部随意解构。

调试可同时打印原字段、连接 .value 和拷贝 .value，确认哪条关系变化。不要用两个 watch 互相同步连接和副本，这容易循环与覆盖；先选单一来源。若确需编辑草稿，复制应是有意隔离，提交或取消时清楚处理。

## 机制与设计

### 连接语义

toRef(object,key) 共享属性所有权，双向写回不是双份状态。接口若只读，应接受只读 ref 或 getter，不能让工具函数悄悄改调用方。

### 归一化

已有 ref 可保留引用，getter 可按需读取。归一化是参数适配，不是验证外部值；服务端 JSON 的类型仍需运行时检查。

## 完整最小示例

连接随源变化，复制容器保持旧值。

保存在 examples/vue-workbench/lessons/lesson_14.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_14.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { reactive, ref, toRef } from 'vue'
const state = reactive({ name: 'Alice' })
const linked = toRef(state, 'name')
const copied = ref(state.name)
state.name = 'Bob'
assert.equal(linked.value, 'Bob')
assert.equal(copied.value, 'Alice')
linked.value = 'Carol'
assert.equal(state.name, 'Carol')
console.log({ source: state.name, copied: copied.value })
```

### 输入与可观察结果

source 为 Carol，copied 仍 Alice。

连接只创建访问桥，副本是独立状态。用于草稿时副本可能正是需要的行为，不能一概称错误，关键在是否预期同步。

## 常见故障与边界

toRef props 不赋予写权限，getter 形式通常只读。双 watch 互同步可能覆盖用户编辑，缺属性与空值也要明确。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

给不存在的 optional 字段建 toRef 再赋值。写只读 composable，接收 getter 并验证源替换后仍读当前值。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/api/reactivity-utilities.html)
- [官方参考 2](https://vuejs.org/guide/components/props.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[13 reactive：代理对象与状态所有权](13-reactive.md)

下一课：[15 toRefs：解构响应式对象的接口](15-toRefs.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
