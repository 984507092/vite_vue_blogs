---
title: "watchEffect：自动依赖与副作用作用域"
description: "理解自动收集同步读取依赖，选择 watch 或 watchEffect 并正确清理。"
track: vue
stage: "02-响应式与组件"
order: 19
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/watchers.html
  - https://vuejs.org/api/reactivity-core.html
---

# watchEffect：自动依赖与副作用作用域

<MechanismDiagram id="vue-watch-flush-cleanup" title="watch：批处理时点与失效清理" />

**读图：** 左侧描述一次变更后的调度：默认 watcher 通常在所属组件 DOM 更新前运行，post 在该组件 DOM 更新后，sync 则走同步触发并失去批处理收益。右侧表示每次回调拥有自己的请求和清理函数；下一轮失效或停止时清理旧工作，旧响应仍要有防覆盖判断。watchEffect 只自动追踪同步执行期间的读取，第一次 await 之后的新读取不会自然成为它的依赖。

## 目标与前置

理解自动收集同步读取依赖，选择 watch 或 watchEffect 并正确清理。

前置：[18 watch：显式来源、回调与清理](18-watch.md)；能读 JavaScript 对象、数组与函数。

## 自动追踪实际读取

watchEffect 立即执行函数，并追踪同步执行期间读取的响应式依赖，依赖变化后重新执行。它适合依赖关系紧密、无需手列来源的副作用，例如把几项状态同步到外部视图。与 computed 不同，它强调执行影响而非返回缓存值；与 watch 不同，它不直接给新旧值，来源由读取决定。

自动不等于所有访问都追踪。异步函数在第一次 await 之后才读取的值，不属于同一同步收集阶段，可能不会触发预期更新。因此关键依赖应在 await 前读取，或用 watch 显式来源。函数调用内部读取也会参与，封装后依赖变得隐蔽，规模大时显式 watch 更易审阅。

每次重跑前清理上次资源，卸载或 stop 时也清理。计时器、订阅与请求不能重复叠加。不要在 effect 中同时读取并无条件写入同一业务链，虽然框架有一些保护，仍可能出现复杂反馈。派生数据使用 computed，避免 effect 把结果写入另一个 ref 制造重复状态。

## 作用域与可控性

组件 setup 同步创建的 effect 绑定实例，外部工具函数和异步创建需显式停止。effectScope 可管理多个副作用，原理课再说明；不要在普通循环里无限创建 effect 不回收。性能调试可观察实际依赖，但调试 hook 不是生产授权机制，也不应依赖内部实现。

选择时看需求：需要新旧值、精确来源或懒执行用 watch；想立即自动追踪少数同步依赖可用 watchEffect；只计算显示用 computed。不是哪个更高级，明确意图比减少一行代码重要。示例用真实 API 展示条件读取改变依赖集合。

## 机制与设计

### 同步边界

追踪发生在同步执行，await 后的读取不要依赖自动收集。先快照所需字段，再请求，清理防旧结果覆盖；显式来源通常更清楚。

### 条件依赖

只有实际执行分支读取的依赖被使用。条件改变后集合可变，框架会清理旧关系；手写教学 effect 若没有清理不等完整实现。

## 完整最小示例

effect 自动读取开关选择的值，stop 后不再运行。

保存在 examples/vue-workbench/lessons/lesson_19.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_19.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { nextTick, ref, watchEffect } from 'vue'
const enabled = ref(true)
const count = ref(1)
const seen = []
const stop = watchEffect(() => seen.push(enabled.value ? count.value : 0))
count.value = 2
await nextTick()
enabled.value = false
await nextTick()
count.value = 3
await nextTick()
assert.deepEqual(seen, [1, 2, 0])
stop()
console.log(seen)
```

### 输入与可观察结果

记录一、二、零；关闭后 count 三不再影响该分支。

条件分支不读 count 时不依赖它，展示动态依赖。不要用 seen 作为生产响应式状态回写，它只是测试观测数组。

## 常见故障与边界

await 后读取漏追踪、effect 内改派生值、重复创建不停止都常见。自动依赖隐藏在嵌套函数时要审阅，别用它替代明确业务事件。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

增加清理计数，验证重跑与 stop 都执行清理。对同一请求逻辑分别写 watch 与 watchEffect，比较依赖和失败处理是否更清楚。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/watchers.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[18 watch：显式来源、回调与清理](18-watch.md)

下一课：[20 生命周期：挂载、更新与卸载清理](20-生命周期.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
