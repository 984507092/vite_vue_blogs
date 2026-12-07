---
title: "toRefs：解构响应式对象的接口"
description: "用 toRefs 暴露多个字段，理解可枚举快照和组合函数返回约定。"
track: vue
stage: "02-响应式与组件"
order: 15
date: 2026-12-04
sources:
  - https://vuejs.org/api/reactivity-utilities.html
  - https://vuejs.org/guide/reusability/composables.html
---

# toRefs：解构响应式对象的接口

<MechanismDiagram id="vue-ref-property-link" title="ref、属性ref与解构快照" />

**读图：** 左侧普通解构在当时读取对象属性，得到一个局部绑定；若值是原始值，它不会因为源属性后来被替换而自动同步。右侧 toRef/toRefs 建立属性访问关系，通过 .value 继续读写源对象的对应键；这是连接，不是深拷贝。独立 ref 自己持有可追踪的 value，模板解包则按 Vue 语境的规则发生，不能推成所有数组、Map或普通 JavaScript都自动解包。

## 目标与前置

用 toRefs 暴露多个字段，理解可枚举快照和组合函数返回约定。

前置：[14 toRef：一个属性的持续连接](14-toRef.md)；能读 JavaScript 对象、数组与函数。

## 解构语法与持续关系

从 reactive 直接解构原始类型字段，会得到当前值；toRefs 将当前可枚举属性各变成连接 ref，再解构仍保持关系。它常用于 composable 返回 reactive 状态，调用者可用清楚变量名。它不是深度复制，也不是把对象递归全部变成 ref，嵌套对象仍按自己的响应式规则。

调用时只处理当前存在的可枚举属性，之后新增字段不会自动出现在已经返回的 refs 对象中。可选字段需要稳定接口或单独 toRef。不要用 toRefs 动态生成任意 API，组合函数返回字段应可预测，TypeScript 才能有效检查。枚举变化与字段值变化是两件事。

toRefs 不改变源对象所有权。连接可写就会写回源，props 和只读对象仍不能随意修改。store 的 state 与 getters 需要专用 storeToRefs，以保留 Pinia 的正确处理；不要把所有方法也一起当 ref。调用方只取所需字段，避免大对象接口泄露不必要能力。

## 组合函数的返回选择

很多 composable 直接返回普通对象，内部字段已经是 ref，这样无需 toRefs。另一种是内部 reactive 后 toRefs 返回；两种都可，选择一致且说明写入方式。不要把 reactive 对象再包多层 ref 后依赖隐式解包，调试会难。命名与类型应帮助读者看出值是快照还是持续引用。

示例展示连接更新和新增字段边界。实际业务避免运行时随意扩字段，尤其表单 schema 应由明确模型控制。响应式接口不是自动的动态类型系统，任意字段仍需验证与生命周期设计。

## 机制与设计

### 枚举时点

toRefs 返回对象的键在调用时确定。字段后续出现，旧返回对象不会新增对应 ref；需要可选属性时用 toRef 或稳定初始化。

### 共享写入

解构后的 ref 并非副本，写入会改变原状态。组件对外返回只读值和动作，可比暴露所有可写连接更容易维护。

## 完整最小示例

解构连接后更新，检查新增字段不会自动进入旧 refs 对象。

保存在 examples/vue-workbench/lessons/lesson_15.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_15.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { reactive, toRefs } from 'vue'
const state = reactive({ count: 1, label: 'A' })
const references = toRefs(state)
const { count, label } = references
count.value = 3
state.label = 'B'
assert.equal(state.count, 3)
assert.equal(label.value, 'B')
state.extra = 'later'
assert.equal('extra' in references, false)
console.log({ count: count.value, label: label.value, extraLinked: 'extra' in references })
```

### 输入与可观察结果

count 三、label B、extraLinked false。示例为 JS，TS 项目应预先声明可选字段。

字段连接持续，但接口键集合不是动态代理。类型严格时不允许随意 state.extra，这种诊断帮助提前发现模型不清。

## 常见故障与边界

误以为递归深转换或自动新增键，toRefs 方法也会产生无意义引用。Pinia 使用 storeToRefs，props 只读限制不会消失。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

把 composable 改成普通对象返回两个 ref，再与 reactive+toRefs 比较。添加可选字段并用 toRef 暴露，记录何时需要稳定初始化。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/api/reactivity-utilities.html)
- [官方参考 2](https://vuejs.org/guide/reusability/composables.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[14 toRef：一个属性的持续连接](14-toRef.md)

下一课：[16 readonly：只读视图与修改入口](16-readonly.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
