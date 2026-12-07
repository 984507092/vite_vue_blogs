---
title: "Scheduler：批处理、微任务与 nextTick"
description: "理解同步状态变化与异步渲染刷新，避免用任意延时等待 DOM。"
track: vue
stage: "04-原理与源码"
order: 48
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/reactivity-fundamentals.html
  - https://vuejs.org/api/reactivity-core.html
  - https://vuejs.org/guide/extras/rendering-mechanism.html
---

# Scheduler：批处理、微任务与 nextTick

<MechanismDiagram id="vue-watch-flush-cleanup" title="watch：批处理时点与失效清理" />

**读图：** 左侧描述一次变更后的调度：默认 watcher 通常在所属组件 DOM 更新前运行，post 在该组件 DOM 更新后，sync 则走同步触发并失去批处理收益。右侧表示每次回调拥有自己的请求和清理函数；下一轮失效或停止时清理旧工作，旧响应仍要有防覆盖判断。watchEffect 只自动追踪同步执行期间的读取，第一次 await 之后的新读取不会自然成为它的依赖。

## 目标与前置

理解同步状态变化与异步渲染刷新，避免用任意延时等待 DOM。

前置：[47 Diff：身份匹配与最小移动的边界](47-Diff.md)；能读 JavaScript 对象、数组与函数。

## 状态立即变，渲染可合并

连续同步修改多个响应式字段，如果每次立刻重渲染会浪费。Vue 将相关更新排入调度队列，去重并在合适时机刷新。读取 ref.value 立刻得到新值，DOM 可能仍旧；nextTick 等待当前更新刷新完成，不等网络、图片和 CSS 动画。把这两层区分，才能写稳定事件逻辑与测试。

JavaScript 微任务是宿主事件循环的一部分，Vue Scheduler 是框架的作业调度层。不是所有 Promise 都代表 Vue 已更新，也不能把 setTimeout 一秒当正确等待方式。watch 的 flush 时点与组件更新相关，sync、pre、post 有不同用途；不要为修时序统一改 sync，可能增加重复执行。

调度还处理作业顺序、父子组件、后置回调与递归保护，完整实现比一个 Set 更复杂。教学微任务队列只演示合并，不提供全部 Vue 语义。源码阅读看具体版本 scheduler，公共代码优先 nextTick 与 watcher 选项，不依赖内部队列字段。

## 测试和性能

测试数据变化用同步断言，测试 DOM 用 await 更新；请求用 flushPromises 或受控 Promise，动画用对应事件。随意 sleep 会在机器快慢变化时不稳定。频繁更新真正瓶颈可能是大量 DOM 和计算，不是调度不够快；先测关键路径，再用虚拟列表或浅层数据优化。

无限更新通常来自 watcher 相互写、updated 中无条件写状态或 getter 副作用。调度递归警告是保护，不应该关闭。先缩小到最小依赖环，改成单一来源和纯派生，比增加延时打断循环更可靠。

## 机制与设计

### 去重批处理

同一作业本轮多次入队可合并，事件次数与渲染次数不同。需要每次用户行为日志在事件层记录，不能靠渲染次数反推。

### 等待范围

nextTick 只针对框架更新，外部系统有独立完成条件。异步组件、网络和图片要各自确认，避免在 DOM 尚未存在时读取。

## 深入设计与验证

### 队列中的再入

作业执行时可能排入新作业，调度器需要定义是否本轮继续、如何排序与如何避免递归。简单 Set 清空可能丢新任务，也可能无限执行；真实实现维护索引、标志和后置回调。教学模型明确只处理预先排入的独立作业，扩展前写再入测试。

### Watch 与组件更新

pre 回调、组件渲染和 post 回调有时序约定，读 DOM 时选正确阶段。同步 watcher 可能对每次数组写立即执行，批量操作成本大；不要用 sync 掩盖设计错误。nextTick 等当前刷新完成，不承诺下一个外部请求或动画。

### 性能排错

记录状态写入、作业执行和 DOM 更新三个数量，才能看去重是否生效。若一次渲染仍很慢，检查大量节点和昂贵计算，而非继续改队列。时间测量用代表性设备和多次样本，单次微任务实验不是性能基准。

## 核心边界再验证

### 刷新失败后的状态

作业抛错后队列标志、索引和后置回调必须恢复，否则后续更新可能永远不再刷新。真实调度实现用清理路径保护，教学队列没有此保证。扩展实验时加入抛错作业，确认新一轮仍能执行；不要只测没有异常的一次微任务。

### 不同等待的证据

为框架刷新、网络完成和动画结束分别使用对应完成信号。把三个阶段都放在一次 nextTick 后断言，会让快机器偶然通过、慢环境失败。测试明确每次等待解决哪个前置条件，才能减少时序碰运气。

## 完整最小示例

最小微任务队列合并同一作业，明确不是完整 Vue Scheduler。

保存在 examples/vue-workbench/lessons/lesson_48.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_48.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const jobs = new Set()
let scheduled = false
let runs = 0
function queue(job) {
  jobs.add(job)
  if (scheduled) return
  scheduled = true
  queueMicrotask(() => { for (const next of jobs) next(); jobs.clear(); scheduled = false })
}
const job = () => runs++
queue(job); queue(job); queue(job)
assert.equal(runs, 0)
await Promise.resolve()
assert.equal(runs, 1)
console.log(runs)
```

### 输入与可观察结果

同步零次，微任务后一次；教学队列不处理递归和父子优先级。

去重按函数身份，同样逻辑但新函数对象不会合并。真实 Vue 按其作业结构管理，不应直接复制此队列上线。

## 常见故障与边界

把 Promise 都当 nextTick、sleep 碰运气、sync 过用、渲染次数当事件次数。教学队列执行中入队也有省略边界。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

用真实 Vue mount 后改值，分别断言数据与 DOM。制造 watcher 环再修单源派生，记录 nextTick 能保证和不能保证的事。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/reactivity-fundamentals.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)
- [官方参考 3](https://vuejs.org/guide/extras/rendering-mechanism.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[47 Diff：身份匹配与最小移动的边界](47-Diff.md)

下一课：[49 Compiler：模板解析、转换与代码生成](49-Compiler与组件源码.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
