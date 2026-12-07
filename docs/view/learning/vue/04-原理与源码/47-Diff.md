---
title: "Diff：身份匹配与最小移动的边界"
description: "理解同级节点匹配、key 和最长递增子序列的作用，不把最小示例当完整算法。"
track: vue
stage: "04-原理与源码"
order: 47
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/rendering-mechanism.html
  - https://vuejs.org/guide/essentials/list.html
---

# Diff：身份匹配与最小移动的边界

<MechanismDiagram id="vue-keyed-diff-identity-movement" title="Vue keyed diff：复用身份与移动节点" />

**读图：** 从新旧子列表比较开始，算法先处理可直接对齐的前后区域，再在剩余区域按 key 与类型寻找可复用节点；缺失旧身份需要卸载，新身份需要挂载。对于已匹配的中间区域，Vue 的 keyed children 实现可用旧索引序列和最长递增子序列减少移动。图展示机制步骤，不把它当成任意输入的复杂度或最少DOM操作保证。重复 key、索引充当身份或不稳定类型会破坏你希望保留的组件状态。

## 目标与前置

理解同级节点匹配、key 和最长递增子序列的作用，不把最小示例当完整算法。

前置：[46 VNode：界面描述与节点唯一性](46-VNode.md)；能读 JavaScript 对象、数组与函数。

## 先判断是否同一节点

Diff 比较前后渲染描述，决定复用、更新、移动、创建和删除。节点类型与 key 共同判断身份，类型变了通常替换；同级列表用稳定 key 对应业务对象。它不理解用户名字是否同一个人，也不按所有可能树编辑穷举全局最优。框架采用符合常见 UI 更新模式的策略。

Vue keyed children 更新有头尾同步、剩余区间映射与移动优化等步骤，完整实现还处理锚点和组件生命周期。最长递增子序列可帮助保留相对顺序不变的一组节点，减少需要移动的数量；它不是说整个 DOM 修改一定达到所有成本维度的数学最优。创建、删除、属性更新与布局成本各不相同。

重复 key 破坏映射，随机 key 让所有项看成新节点，下标 key 在重排时让状态跟位置。正确身份比背算法名更重要。列表中表单输入、动画与组件局部状态最容易暴露错误；固定无交互文字看起来可能一切正常，但不代表身份设计正确。

## 学习模型与真实实现

可以先写 key 映射输出操作计划，理解新增删除与复用，再读具体版本 runtime-core renderer。不要将几十行教学算法称完整 Vue Diff，因为它没有 Fragment、Teleport、Suspense、组件和宿主锚点。源码版本记录 tag 或 commit，内部函数位置不是公共保证。

下面只算 key 集合差与旧索引序列，不执行 DOM，也不实现 LIS 移动。输出帮助理解哪项可复用；实际移动与状态保持由真实组件测试验证。对于性能优化，先确保 key 和数据稳定，再测渲染，不先重写框架。

## 机制与设计

### 映射关系

新 key 在旧集合找到表示候选复用，还需类型一致。旧无新为删除，新无旧为创建；重复 key 必须提前拒绝。

### 移动优化

旧索引序列中递增部分保持相对顺序，其他可能移动。LIS 是算法工具，不替代组件类型、锚点和副作用处理。

## 深入设计与验证

### 为什么不追求任意树全局最优

UI 常见更新有相同类型与稳定同级身份，框架利用这些约束减少比较。全局树编辑最优成本很高，而且移动、创建和布局真实成本难统一。理解假设比背最小移动更重要，数据结构配合稳定 key 才能让优化有效。

### LIS 的输入含义

新列表中可复用项对应旧位置序列，递增子序列表示相对顺序可保留的一组。算法只对剩余区域移动决策提供帮助，不负责属性更新、组件生命周期、锚点或跨类型替换。测试独立 LIS 和真实渲染分别进行，不能前者正确就宣布 Diff 全部正确。

### 状态验证

使用带输入和局部 ref 的行组件做插入、删除与反转，观察状态跟业务 ID。文本恰好正确可能掩盖位置复用错误，用户输入和焦点更能揭示身份问题。性能优化不能牺牲这类正确性。

## 核心边界再验证

### 锚点和宿主操作

移动不是修改一个数组下标，渲染器要找到真实插入锚点，Fragment 和组件可能对应多节点范围。删除还触发生命周期与资源清理，不能只从 DOM 移除一个元素。教学集合差省略这些细节，因此输出操作计划只能帮助理解，不能直接充当宿主 patch。

### 验证身份优先

先确认状态属于正确对象，再比较移动次数。更少操作但把用户输入复用到错误条目，仍然是错误实现，不能算性能优化成功。

## 完整最小示例

计算重排后的复用与新增删除集合。

保存在 examples/vue-workbench/lessons/lesson_47.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_47.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const oldKeys = ['a', 'b', 'c']
const nextKeys = ['c', 'a', 'd']
if (new Set(nextKeys).size !== nextKeys.length) throw new Error('duplicate_key')
const oldIndex = new Map(oldKeys.map((key, index) => [key, index]))
const reused = nextKeys.filter(key => oldIndex.has(key))
const created = nextKeys.filter(key => !oldIndex.has(key))
const removed = oldKeys.filter(key => !nextKeys.includes(key))
console.log({ reused, created, removed, oldPositions: reused.map(key => oldIndex.get(key)) })
assert.deepEqual(created, ['d'])
assert.deepEqual(removed, ['b'])
```

### 输入与可观察结果

复用 c、a，创建 d，删除 b，旧位置二、零；不声称已执行最少 DOM 移动。

身份匹配先于移动，类型检查在此省略。真实 Diff 还要更新 props 与子树，集合差只是局部理解工具。

## 常见故障与边界

把 LIS 当全部 Diff、随机 key、重复 key、仅看文本不测局部状态。内部源码升级后需重新定位，不能背旧函数名当当前实现。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

给节点加类型，key 相同类型不同应替换；用真实组件重排输入列表测状态。实现独立 LIS 测试并清楚列出没有覆盖的渲染能力。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/rendering-mechanism.html)
- [官方参考 2](https://vuejs.org/guide/essentials/list.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[46 VNode：界面描述与节点唯一性](46-VNode.md)

下一课：[48 Scheduler：批处理、微任务与 nextTick](48-Scheduler.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
