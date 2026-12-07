---
title: "track：依赖收集与 Effect 清理"
description: "建立 target-key-effect 关系，理解动态分支和嵌套副作用。"
track: vue
stage: "04-原理与源码"
order: 44
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/reactivity-in-depth.html
  - https://vuejs.org/api/reactivity-core.html
---

# track：依赖收集与 Effect 清理

<MechanismDiagram id="vue-effect-branch-cleanup" title="响应式分支：正向依赖与反向清理" />

**读图：** 左侧是副作用执行与读取：当前活动 effect 只订阅本轮实际访问的目标和键。右侧反向保存 effect 曾加入的依赖集合，重跑前清理旧关联，再依据新分支重建；stop 则切断订阅并按约定停止后续自动执行。嵌套 effect 必须恢复上一层活动上下文，异常也要走 finally。图对应教学实现的清理模型，当前 Vue 内部可能通过版本化链等结构维护同样目标，不能把某一种容器形状当作稳定公共 API。

## 目标与前置

建立 target-key-effect 关系，理解动态分支和嵌套副作用。

前置：[43 Reflect：转发操作与 Receiver](43-Reflect.md)；能读 JavaScript 对象、数组与函数。

## 记录谁读了哪个属性

依赖收集把目标对象、属性 key 和当前执行的 effect 关联。常见教学结构是 WeakMap(target -> Map(key -> Set(effect)))。effect 执行期间设置活动函数，get trap 调用 track；普通读取若没有活动 effect 就不登记。这样写入某属性时知道哪些计算可能失效，而不是重跑全应用。

动态分支要求清理。effect 开始读 a，条件切换后只读 b，旧 a 依赖应移除，否则 a 继续触发无效更新。effect 自身保存参与的依赖集合，重跑前清理再收集。嵌套 effect 需要栈恢复父活动函数，不能一个全局变量直接清空；停止还要移除所有依赖。

读取不只 get。in、Object.keys、数组 length 和集合迭代有各自依赖类型，完整 Vue 用更复杂结构和优化。教学模型只做属性读取时要明确省略，不把小实现跑通称全部源码。依赖存储也有内存问题，WeakMap 目标弱引用不代表 effect 永远无泄漏，停止清理仍重要。

## 调试依赖

不更新先查读取是否发生在 effect 内、是否已解构快照、是否走原对象、是否条件分支没读。过度更新查残留依赖和错误合并。不要一上来把所有字段都 track，这会掩盖缺陷又降低性能。调试日志要只用于开发，不把依赖内部对象当稳定公共接口。

下面独立实现最小 track，展示两个字段映射到不同 effect。它不含嵌套和清理，所以机制解释中特别说明扩展要求；后续 trigger 与 Scheduler 分开学习，让每个知识点有明确边界。

## 机制与设计

### 关系结构

目标身份和 key 分层，Set 去重同一 effect 重复读取。WeakMap 不枚举所有目标，适合随对象生命周期释放；调试工具另有观测方式。

### 清理契约

每次运行重建实际依赖，停止删除关系。没有清理的教学实现只能展示初始关系，不能用于复杂条件与长期运行。

## 深入设计与验证

### 条件分支清理过程

effect 每次运行先从旧依赖 Set 删除自己，再在当前读取中加入新 Set，同时更新反向 deps。这样条件从读 a 变为读 b 后，a 不再触发它。测试应先改条件、再改旧字段，确认执行次数不增长；只测试初始收集无法发现残留关系。

### 嵌套与异常恢复

父 effect 运行中创建子 effect，活动上下文需要栈，子结束恢复父；若子抛异常，也应通过 finally 恢复。否则后续普通读取可能被错登记到已经失败的函数，形成看不见的泄漏。stop 时删除关系并释放资源，不仅将一个 active 标志设 false。

### 清理与调度结合

正在触发的集合可能被清理，需稳定执行队列。track 负责关系，trigger 负责失效，scheduler 负责时机，职责清楚才容易定位重复执行究竟来自哪里。不要把三层糊在一个全局回调数组里。

## 核心边界再验证

### WeakMap 与强引用

目标弱引用不代表所有对象都能释放。依赖 Set 引用 effect，effect 闭包可能引用组件和资源；如果外部管理器继续持有它，仍会泄漏。停止时移除反向依赖和外部订阅，生命周期测试反复创建销毁观察数量，而不是只检查 WeakMap 类型。

### 读取时机

在 effect 外提前解构数字，effect 内只读快照，就没有目标属性访问可收集。修复是改变读取路径，用 getter 或 ref 连接，而不是在 track 里猜这个数字来自谁。这个例子说明响应式依赖是运行时访问关系，变量名字和业务关联不能自动生成关系。

### 依赖断言的最小单位

每个断言同时写出读取字段和预期触发集合，避免只看总次数。旧字段不再触发、新字段能够触发，两侧都验证才说明清理关系正确。

## 完整最小示例

最小收集器只记录当前活动函数。

保存在 examples/vue-workbench/lessons/lesson_44.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_44.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const bucket = new WeakMap()
let active
function track(target, key) {
  if (!active) return
  let keys = bucket.get(target)
  if (!keys) bucket.set(target, keys = new Map())
  let effects = keys.get(key)
  if (!effects) keys.set(key, effects = new Set())
  effects.add(active)
}
const target = {}
const first = () => {}
const second = () => {}
active = first; track(target, 'a'); track(target, 'a')
active = second; track(target, 'b')
active = undefined
assert.equal(bucket.get(target).get('a').size, 1)
assert(bucket.get(target).get('b').has(second))
console.log('target-key-effect collected')
```

### 输入与可观察结果

a 去重为一个 effect，b 对应 second，断言后打印收集完成。

没有响应式代理也能独立验证关系结构。真正框架由 get 自动调用 track，活动上下文和生命周期由 effect 管理。

## 常见故障与边界

全局 active 不支持嵌套，没清理会残留，只有 get 不覆盖枚举集合。不要把依赖图当业务事实或权限。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

给 effect 反向保存 deps，重跑前删除；实现嵌套栈与 stop。用条件切换测试旧字段不再触发，记录省略能力。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/reactivity-in-depth.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[43 Reflect：转发操作与 Receiver](43-Reflect.md)

下一课：[45 trigger：变化分类与副作用调度](45-触发更新trigger.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
