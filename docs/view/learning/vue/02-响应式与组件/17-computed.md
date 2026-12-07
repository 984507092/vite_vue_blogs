---
title: "computed：派生状态、缓存与纯计算"
description: "用依赖驱动计算值，避免重复状态和有副作用的 getter。"
track: vue
stage: "02-响应式与组件"
order: 17
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/computed.html
  - https://vuejs.org/api/reactivity-core.html
---

# computed：派生状态、缓存与纯计算

<MechanismDiagram id="vue-computed-cache-invalidation" title="computed：按依赖缓存与按需重新求值" />

**读图：** 左列展示首次读取时运行纯 getter、收集依赖并保存结果。右列展示后续流程：源依赖变化使缓存可能需要更新，再次读取时判断能否复用；需要更新才回到 getter，否则返回缓存。虚线是重新计算的条件分支，不表示每次源变化都立即执行 getter。DOM 更新和异步请求属于另一层生命周期。

## 目标与前置

用依赖驱动计算值，避免重复状态和有副作用的 getter。

前置：[16 readonly：只读视图与修改入口](16-readonly.md)；能读 JavaScript 对象、数组与函数。

## 可以算出的数据不再存一份

列表和搜索词是状态，筛选结果、完成数量和合计可以从它们计算。若每次添加删除还手动同步 count、filtered、total，多条路径容易漏更新。computed 将派生关系集中定义，读取时取得结果，源依赖变化后失效；它解决一致性和重复计算，不是给所有函数加缓存。

getter 应纯粹：不请求网络、不写其他状态、不操作 DOM，不生成每次不同的随机值。它可能按需计算，执行时机由依赖和读取决定；将副作用放进去会导致难解释的重复、循环或根本没执行。异步请求放事件或 watcher，结果再进入状态。计算得到的数组对象也不应被下游随意修改。

computed 缓存基于响应式依赖。Date.now 没有响应式来源，不会自动随时间更新；外部普通变量变化也不触发。方法每次调用执行，computed 重复读取可复用结果，适合依赖明确且多处使用的派生值。不要把缓存误当跨请求持久化或性能保证，真实昂贵计算仍需测量。

## 可写计算值的取舍

可写 computed 用 getter 与 setter 映射源，例如全名拆成姓和名。但它不是两份状态互相同步，setter 应有明确逆映射，处理非法输入。复杂表单草稿通常显式状态与提交更清楚，不必强行把所有输入装进可写计算。组件 v-model 可使用这种桥接，但不可直接改 prop。

排序时尤其小心。computed getter 中 items.sort 会修改源，违反纯计算；用复制后排序。过滤结果依赖元素字段，更新这些字段会失效。性能问题先看列表规模和渲染，别以为 computed 自动让一万节点便宜；虚拟列表在后面独立讲。

下面用计数器观察缓存。计数器只作实验测量，不属于业务 getter 设计；正式 getter 不修改可见状态。通过真实 Vue API 验证重复读取与依赖失效，不需要浏览器。

## 机制与设计

### 依赖缓存

首次读取求值，依赖变化后下次读取重算。未被读取可保持惰性，依赖未变多次读取不重算；这与每次渲染调用方法不同。

### 单一来源

computed 消除派生副本，不能替代真正可编辑状态。用户输入草稿可能独立于服务器值，需明确提交与取消，不要混成自动覆盖的派生字段。

### 确定性

相同依赖应得到相同结果，方便测试与 SSR。随机、当前时刻和外部状态需显式响应式输入，避免客户端和服务端不同。

## 深入设计与验证

### 计算缓存与业务缓存

computed 的缓存寿命由依赖和使用决定，不能当跨页面持久结果或网络缓存。后端数据刷新后源变化会失效；组件卸载后是否保留取决于状态作用域。若需要带版本的业务缓存，单独设计键、期限和权限，不能只把请求包进 computed 就认为完成。

### 结果引用与下游更新

getter 每次返回新对象可能让下游看到不同引用，即使某些字段相同。先保证正确，再用实际性能分析决定是否稳定结果；不要为保持引用直接修改旧计算产物。测试关注输入变化与输出语义，避免只断言求值次数而忽略结果正确。

## 核心边界再验证

### 可写计算的约束

若提供 setter，先写清从输入到源字段的映射和非法输入策略。全名拆分只是演示，真实姓名未必两个词，不能用技术方便替代领域规则。getter 与 setter 的关系用往返测试验证，非可逆映射就使用显式提交动作，不强行包装成双向计算。

## 完整最小示例

读取缓存、修改依赖后重新计算。

保存在 examples/vue-workbench/lessons/lesson_17.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_17.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { computed, ref } from 'vue'
const prices = ref([2, 3])
let evaluations = 0
const total = computed(() => { evaluations += 1; return prices.value.reduce((sum, value) => sum + value, 0) })
assert.equal(total.value, 5)
assert.equal(total.value, 5)
assert.equal(evaluations, 1)
prices.value.push(4)
assert.equal(total.value, 9)
assert.equal(evaluations, 2)
console.log({ total: total.value, evaluations })
```

### 输入与可观察结果

总计九、求值两次；重复读取未增加求值。

测试计数只是观测内部求值，不是推荐副作用。源数组变化使缓存失效，下次读取再计算；DOM 调度是另一个层次。

## 常见故障与边界

getter 发请求、改源 sort、用 Date.now 当自动时钟、修改计算结果都易出错。缓存不是永久存储，使用前先建清楚数据依赖。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

为任务列表算完成率和筛选集合，不另存计数。测试源变更、条件变更和零项，getter 不修改任何业务状态。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/computed.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[16 readonly：只读视图与修改入口](16-readonly.md)

下一课：[18 watch：显式来源、回调与清理](18-watch.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
