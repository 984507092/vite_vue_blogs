---
title: "reactive：代理对象与状态所有权"
description: "理解 reactive 的对象限制、解构问题与整体替换策略。"
track: vue
stage: "02-响应式与组件"
order: 13
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/reactivity-fundamentals.html
  - https://vuejs.org/guide/extras/reactivity-in-depth.html
---

# reactive：代理对象与状态所有权

<MechanismDiagram id="vue-reactive-dependency-flow" title="Vue 响应式：读取依赖与写入通知" />

**读图：** 左列描述副作用执行期间的读取：通过代理访问属性，track 把当前副作用关联到对应目标与键。右列从代理写入开始，只有写入成功并符合变化语义才通知相关依赖，随后由调度策略安排执行。虚线返回重读过程，分支变化时依赖也要维护；trigger 不是直接修改 DOM 的同义词。

## 目标与前置

理解 reactive 的对象限制、解构问题与整体替换策略。

前置：[12 ref：值容器、解包与替换](12-ref.md)；能读 JavaScript 对象、数组与函数。

## 代理拦截属性访问

reactive 返回对象代理，读取与写入属性被 Vue 追踪。它适合多个相关字段组成的稳定对象，例如表单或局部配置。返回代理不等于原始对象本身，两者身份不同；始终通过代理读写，绕回原对象修改可能不触发依赖。响应式不是把 JavaScript 对象所有操作都变成魔法。

reactive 主要用于对象类型，数字和字符串等原始值用 ref。代理本身的绑定如果被整个换掉，之前副作用仍可能读旧代理，所以不要随意 state = reactive(newObject) 期待所有引用自动切换。需要整体替换可用 ref，或按明确字段更新原代理；Object.assign 也要处理旧字段残留，不是无条件重置。

解构数字属性得到快照，失去持续读取代理的关系；对象属性解构可能仍拿到嵌套代理，但替换原属性后旧引用仍旧。toRef 与 toRefs 为属性建立连接，后面独立讲。把响应式对象传给函数时，函数若再解构也可能断关系，接口设计要说明接值、ref 还是 getter。

## 深层转换与外部系统

嵌套对象通常深层响应，集合也有专门处理。外部类实例、DOM 对象和大型不可变结构不一定适合深转换，可用 markRaw 或浅层 API，但先确定需要什么通知。代理身份会影响 Set、Map 和对象比较，业务 ID 比对象引用更稳定。不要拿原始对象与代理比较后推断是同一记录。

reactive 共享不等于所有组件可随意改。父子通信仍单向，store 动作集中业务变化。将代理给第三方库可能产生额外读取与写入，需要适配层。SSR 下模块级共享代理可能跨用户污染，创建状态放请求或应用实例范围。

调试先确认读取发生在响应式副作用中、写入走代理、值是否被解构、是否持有旧引用。不要见不更新就到处加 watch；watch 监听同一个断开的快照也无法修复。理解依赖来源比增加重复同步代码更重要。

## 机制与设计

### 属性依赖

副作用追踪实际读取字段，未读取字段变化不一定使它重算。条件分支改变读取集合，Vue 会维护依赖；手写最小模型若不清理会残留，原理课说明差异。

### 替换设计

稳定对象可更新属性，可整体替换的数据用 ref 更直观。两者不是哪个高级，而是状态寿命和接口不同；选一种明确约定，减少隐藏旧引用。

### 原始对象

toRaw 可临时拿原始对象，但不应长期混用绕开追踪。业务判断使用稳定 ID，避免代理与原对象身份差造成重复记录。

## 深入设计与验证

### 整体重置的字段策略

Object.assign(state, defaults) 只覆盖已有同名字段，不删除额外字段。动态表单和接口对象若允许字段变化，应明确白名单重建或使用 ref 整体替换；重置不仅把几个值改空。测试加入一个旧版本额外字段，确认新状态不会继续携带并提交，避免隐藏数据残留。

### 代理与身份比较

缓存、选择集合和列表身份优先使用业务 ID。若将原对象放 Set，再用代理查询，严格身份可能不一致；不要为修复重复到处调用 toRaw。先统一数据入口和比较契约，原始引用只在确有需求的边界短暂使用，避免绕过通知。

## 核心边界再验证

### 业务对象和代理边界

接口解析先得到经过验证的领域对象，再进入 reactive，避免把 unknown 直接深代理后以为类型可信。重置策略也应与接口版本一致，新增字段不自动成为允许提交字段。提交时按白名单构造 DTO，而非把整个代理 JSON 化发送；响应式通知和数据授权始终是不同职责。

## 完整最小示例

代理更新可被 computed 追踪，解构快照不会改变。

保存在 examples/vue-workbench/lessons/lesson_13.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_13.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { computed, reactive } from 'vue'
const original = { count: 1, name: 'Alice' }
const state = reactive(original)
const { count } = state
const total = computed(() => state.count + 1)
state.count = 4
assert.equal(count, 1)
assert.equal(total.value, 5)
assert.notEqual(state, original)
console.log({ snapshot: count, current: state.count, total: total.value })
```

### 输入与可观察结果

快照一、当前四、派生五，代理与原对象不严格相等。

computed 每次读取代理字段，解构只读一次。两者差异来自访问路径，不是名字或语法是否更简洁。

## 常见故障与边界

整体换代理、从原对象写入、解构快照和对象身份比较都可能误导。Object.assign 不会删旧字段，重置需明确字段模型。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

为表单实现重置，旧字段也正确清除。将函数参数改成 getter，比较直接数字与 getter 在 reactive 更新后表现。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/reactivity-fundamentals.html)
- [官方参考 2](https://vuejs.org/guide/extras/reactivity-in-depth.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[12 ref：值容器、解包与替换](12-ref.md)

下一课：[14 toRef：一个属性的持续连接](14-toRef.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
