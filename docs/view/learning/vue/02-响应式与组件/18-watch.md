---
title: "watch：显式来源、回调与清理"
description: "观察明确数据源并管理外部副作用，避免深监听和异步竞态。"
track: vue
stage: "02-响应式与组件"
order: 18
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/watchers.html
  - https://vuejs.org/api/reactivity-core.html
---

# watch：显式来源、回调与清理

<MechanismDiagram id="vue-watch-flush-cleanup" title="watch：批处理时点与失效清理" />

**读图：** 左侧描述一次变更后的调度：默认 watcher 通常在所属组件 DOM 更新前运行，post 在该组件 DOM 更新后，sync 则走同步触发并失去批处理收益。右侧表示每次回调拥有自己的请求和清理函数；下一轮失效或停止时清理旧工作，旧响应仍要有防覆盖判断。watchEffect 只自动追踪同步执行期间的读取，第一次 await 之后的新读取不会自然成为它的依赖。

## 目标与前置

观察明确数据源并管理外部副作用，避免深监听和异步竞态。

前置：[17 computed：派生状态、缓存与纯计算](17-computed.md)；能读 JavaScript 对象、数组与函数。

## 监听变化，而不是再存派生值

watch 适合响应源变化执行外部动作，例如按查询请求资料、同步受控存储或调用第三方 API。若只需从状态算另一个值，computed 更直接。watch 显式声明源，可接 ref、getter、响应式对象或来源数组；传 state.count 只是数字快照，传 () => state.count 才能持续追踪该属性。

回调可取得新旧值，默认通常延迟到变化时。immediate 用于首次也执行，deep 用于嵌套遍历，但深监听有成本，且同对象深字段变化时新旧引用可能相同。不要期待 oldValue 是深拷贝历史。真正需要审计差异应显式快照与事件，不靠 deep 回调猜。

异步请求存在竞态。查询 A 发出后改为 B，A 可能更晚回来覆盖 B。清理函数可取消或忽略旧结果，回调进入下一次前撤销上次工作；具体清理 API 版本与同步注册要求按文档。取消请求也不保证外部写入回滚，watch 触发的副作用尽量幂等与只读。

## 调度时点影响 DOM

默认回调时点与组件更新有关系，需要更新后 DOM 用 flush:post，纯同步业务可谨慎用 sync。sync 对每次变化立即触发，批量修改可能执行很多次，不能为了看起来及时全改同步。大部分数据逻辑不需要 DOM 时点，应保持默认并用测试等待 nextTick。

在组件 setup 同步创建的 watcher 通常随组件卸载停止；异步创建或外部作用域要明确 stop。清理计时器、订阅与请求，避免组件消失仍写状态。不要用两个 watch 互相同步重复状态，容易循环覆盖；优先单一来源与明确事件。

下面真实 watch 显式来源，连续修改后等待调度，检查只观察到最终变化。随后 stop 防后续响应。它展示批处理与停止，不测网络取消，异步请求课另给完整竞态处理。

## 机制与设计

### 来源声明

getter 读取具体字段，避免无意深监听整个大对象。多个来源数组回调对应新旧集合，参数顺序要稳定，不按对象枚举猜。

### 清理与竞态

每次回调创建的资源应注册清理，旧异步结果不再有资格写当前状态。AbortController 与忽略标记可配合，真实副作用仍需业务确认。

### 反馈循环

回调写回自己监听源可能重复触发。必要写入有边界条件，普通派生值用 computed，不把 watch 当所有状态变化的胶水。

## 深入设计与验证

### 深监听不是审计记录

deep 回调里新旧值可能是同一个代理，不能据它直接生成可靠变更日志。需要审计时在业务动作记录变更前后快照和主体，或对受控字段显式比较。对大对象盲目 deep 还会遍历很多无关数据，先定义真正影响副作用的来源，性能与可理解性都会更好。

### 竞态的完整收尾

旧请求的成功、失败和 finally 都可能晚到，不只是成功结果会覆盖。请求身份检查应覆盖所有写状态路径；旧失败不能把新成功变红，旧 finally 不能把新 pending 关闭。测试故意安排旧慢新快、旧失败新成功，验证只有当前请求有资格更新。

## 核心边界再验证

### 副作用停止后的保证

stop 阻止后续响应，不一定取消已经发出的网络副作用。清理应取消可取消请求或撤销回写资格，业务写入用操作 ID 查询结果。组件卸载后测试没有新状态更新和遗留计时器，不能只检查 watcher 回调次数。

## 完整最小示例

修改源后 nextTick，检查回调和 stop。

保存在 examples/vue-workbench/lessons/lesson_18.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_18.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { nextTick, ref, watch } from 'vue'
const query = ref('a')
const seen = []
const stop = watch(query, (value, old) => seen.push([old, value]))
query.value = 'b'
query.value = 'c'
await nextTick()
assert.deepEqual(seen, [['a', 'c']])
stop()
query.value = 'd'
await nextTick()
assert.equal(seen.length, 1)
console.log(seen)
```

### 输入与可观察结果

只记录 a 到 c，stop 后 d 不触发。

批处理合并本轮同步变化，watch 不是完整事件日志。需要每一次用户操作记录应在事件层完成，而非依赖 watcher 不漏任何中间值。

## 常见故障与边界

传值快照不追踪，deep 不提供旧深拷贝，异步晚到覆盖与未清理资源常见。sync 会增加调用次数，不可当普遍修复。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

监听对象单字段和两个来源，测试 immediate。实现请求取消或过期忽略，连续输入后只有最新结果可写入，卸载后不更新。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/watchers.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[17 computed：派生状态、缓存与纯计算](17-computed.md)

下一课：[19 watchEffect：自动依赖与副作用作用域](19-watchEffect.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
