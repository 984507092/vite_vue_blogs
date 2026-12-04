---
title: "readonly：只读视图与修改入口"
description: "通过只读状态和显式动作维护所有权，理解它不等于安全权限或深冻结。"
track: vue
stage: "02-响应式与组件"
order: 16
date: 2026-12-04
sources:
  - https://vuejs.org/api/reactivity-core.html
  - https://vuejs.org/guide/components/provide-inject.html
---

# readonly：只读视图与修改入口

## 目标与前置

通过只读状态和显式动作维护所有权，理解它不等于安全权限或深冻结。

前置：[15 toRefs：解构响应式对象的接口](15-toRefs.md)；能读 JavaScript 对象、数组与函数。

## 限制调用方怎样修改状态

readonly 返回只读代理视图，调用方可读取并建立响应式依赖，但通过该代理写入会被阻止并在开发中警告。原始拥有者仍可修改源，视图随之变化；所以它不是不可变快照，也不是 Object.freeze。它适合向子组件或注入消费者暴露状态，同时把业务变化集中在动作函数。

普通 readonly 通常深层包装，shallowReadonly 只保护根层，选择时明确嵌套对象是否允许修改。类型层 Readonly 与运行时代理也是不同保障，TypeScript 不会阻止浏览器控制台和外部 JSON。权限与数据保密仍由服务端和工具层控制，不把只读代理当安全沙箱。

提供状态与动作比暴露任意可写对象更可维护。动作检查范围、清理关联字段和记录错误，调用方不能绕过业务不变量。不要为了省一个事件直接把源对象传给所有子组件；组件树大后很难知道谁写了什么。开发警告应修接口，而不是用 toRaw 绕过。

## 只读仍有生命周期

只读视图引用源，源对象替换方式影响连接；若持有旧代理，可能继续读旧对象。对可替换整体状态使用 ref 与只读封装，并说明返回的是 ref 还是对象。外部库可能尝试写入传入对象，若不兼容就传明确副本，而不是关闭只读。副本是否需要深拷贝取决于嵌套结构。

测试重点是合法动作更新后视图变化、非法写入不改变源，以及关联不变量。不要在正式测试里只检查 console.warn 次数，行为更重要；警告格式可能随版本变化。示例不故意触发警告，只展示拥有者更新与只读读取。

## 机制与设计

### 视图与快照

readonly 仍跟随源，快照需显式复制。想记录某次状态用于审计，不能只存一个只读代理，它后续会变化。

### 动作边界

动作不仅赋值，还保护业务条件。只读 API 让调用方知道可观察与可修改能力，降低隐藏耦合，但不代替服务端授权。

## 完整最小示例

只读消费者读取，拥有者动作更新源。

保存在 examples/vue-workbench/lessons/lesson_16.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_16.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { isReadonly, reactive, readonly } from 'vue'
const source = reactive({ count: 0 })
const view = readonly(source)
function increment() { source.count += 1 }
assert.equal(isReadonly(view), true)
increment()
assert.equal(view.count, 1)
console.log({ readonly: isReadonly(view), count: view.count })
```

### 输入与可观察结果

readonly 为 True 对应 JS true，count 一；视图不是静态快照。

不触发非法赋值避免把警告当结果。实际组件提供 view 与 increment，让消费者只能走动作表达意图。

## 常见故障与边界

只读不冻结源、不保护秘密、不阻止拥有者修改。toRaw 绕过只读会破坏接口，浅层只读的嵌套仍需注意。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

设计账户状态只读视图与受控余额动作，拒绝非法变化。另存深拷贝快照并比较后续更新，解释视图与审计记录不同。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/api/reactivity-core.html)
- [官方参考 2](https://vuejs.org/guide/components/provide-inject.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[15 toRefs：解构响应式对象的接口](15-toRefs.md)

下一课：[17 computed：派生状态、缓存与纯计算](17-computed.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
