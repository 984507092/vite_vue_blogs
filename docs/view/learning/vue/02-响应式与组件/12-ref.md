---
title: "ref：值容器、解包与替换"
description: "理解 ref 的 .value、深层转换与模板解包，正确保存可替换状态。"
track: vue
stage: "02-响应式与组件"
order: 12
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/reactivity-fundamentals.html
  - https://vuejs.org/api/reactivity-core.html
---

# ref：值容器、解包与替换

<MechanismDiagram id="vue-ref-property-link" title="ref、属性ref与解构快照" />

**读图：** 左侧普通解构在当时读取对象属性，得到一个局部绑定；若值是原始值，它不会因为源属性后来被替换而自动同步。右侧 toRef/toRefs 建立属性访问关系，通过 .value 继续读写源对象的对应键；这是连接，不是深拷贝。独立 ref 自己持有可追踪的 value，模板解包则按 Vue 语境的规则发生，不能推成所有数组、Map或普通 JavaScript都自动解包。

## 目标与前置

理解 ref 的 .value、深层转换与模板解包，正确保存可替换状态。

前置：[11 v-model：输入状态与双向绑定契约](../01-基础与模板/11-表单绑定v-model.md)；能读 JavaScript 对象、数组与函数。

## 让一个值具有可追踪身份

普通变量赋值不会自动通知 Vue。ref 把值放进有稳定身份的容器，脚本通过 .value 读写，响应式副作用在读取时收集依赖，写入变化时触发。容器不变，内部值可从数字换成另一个数字，也可替换整个数组或对象；这适合请求结果、选择项和可整体重置的状态。

模板顶层 ref 通常自动解包，所以写 count 而不是 count.value；脚本仍需 .value。解包有上下文规则，嵌套在普通对象、数组或集合中的 ref 不应随意假设都自动解包。模板看起来能显示对象，不代表所有运算也按预期。类型和实际运行一起验证，避免用 any 掩盖忘记 value 的错误。

ref 保存对象时通常进行深层响应式转换，嵌套字段可追踪。外部库的大对象、不可变快照或性能敏感数据可考虑 shallowRef，只跟踪容器替换；此时改嵌套字段不会自动触发，必须明确更新模式。不要为了性能盲目全部 shallow，先理解依赖与测量。

## 引用和对象身份

从 ref.value 取出原始值后，局部变量不是新的 ref；对数字解构只得到快照，之后不会跟着更新。需要持续关系用 computed 或 toRef，不能以变量名字相同推断仍响应。对象引用则可能仍是代理，但替换 ref.value 后旧对象引用不会自动指向新对象，业务要知道持有的是当前值还是旧快照。

同一状态不要同时由多个无约束源控制。例如组件内部 ref 复制 props 后，父更新不一定同步；用受控 props/事件，或明确定义本地草稿与提交。响应式解决通知，不决定业务所有权。全局共享 ref 也有跨实例和 SSR 请求隔离问题，不能随意放模块顶层。

## 更新批处理与调试

赋值会更新响应式值，DOM 更新通常批处理到下一次调度。立即读取 count.value 得到新值，不代表立即读 DOM 也已变化；需要 nextTick 等待框架刷新。测试区分数据断言和 DOM 断言，避免加任意延时碰运气。连续同值赋值不应被当作事件计数，状态变化与事件发生不同。

下面真实运行 Vue 的 ref 和 computed，不只手写容器模型。断言展示整体替换和旧快照差异，帮助理解“引用容器稳定”和“内部对象可变化”两层身份。原理课会另用最小实现解释依赖，但公共用法以此处 API 为准。

## 机制与设计

### 深与浅

普通 ref 对对象的深转换适合大部分局部状态；shallowRef 适合外部不可变结构，更新时替换根值。它不是自动更快的通用开关，深层变更不通知会成为隐蔽错误。

### 解包边界

模板顶层绑定和脚本访问规则不同。数组、Map 和普通嵌套对象要看实际类型，别把所有 .value 删除。保持统一命名并使用严格类型，比依赖隐式转换更可靠。

### 副作用与值

computed 读取 ref 建立派生关系，事件修改源。不要在 computed getter 修改 ref；循环依赖与隐藏写入会让调度难以解释。

## 深入设计与验证

### 容器替换与异步结果

请求返回时用 data.value = parsed 可以明确替换整份结果，但同时持有旧 data.value 的其他模块不会自动改指向。需要共享当前值时传 ref 或 getter，需固定快照时复制，并在接口名表达两者差异。测试不仅检查当前字段，也检查旧引用是否按预期保持旧数据，避免把替换误当深修改。

### 模板解包的验证方法

先用脚本打印 isRef 与实际访问层级，再在模板做最小运算。不要因为插值把对象格式化得好看，就推断数组元素运算也无需 value。严格类型和实际示例共同确认，错误修访问路径，不用重复包 ref 掩盖。

## 完整最小示例

真实 ref 的替换、快照和 computed 更新。

保存在 examples/vue-workbench/lessons/lesson_12.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_12.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { computed, ref } from 'vue'
const count = ref(1)
const snapshot = count.value
const doubled = computed(() => count.value * 2)
count.value = 3
assert.equal(snapshot, 1)
assert.equal(doubled.value, 6)
const user = ref({ name: 'Alice' })
const old = user.value
user.value = { name: 'Bob' }
assert.equal(old.name, 'Alice')
assert.equal(user.value.name, 'Bob')
console.log({ count: count.value, doubled: doubled.value, snapshot })
```

### 输入与可观察结果

输出 count 3、doubled 6、snapshot 1；对象替换不改变旧对象引用。

computed 跟随 ref 读取，snapshot 是当时数字。代码用真实 Vue 包，脚本运行可验证值层行为，但没有挂载 DOM，因此不声称界面已更新。

## 常见故障与边界

脚本忘 .value、解构丢关系、浅层容器改深字段、保存旧对象引用都常见。响应式值变化不等于 DOM 同步变化，nextTick 用在需要 DOM 结果时。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

比较 ref 与 shallowRef 的深字段修改，再用 nextTick 测挂载组件 DOM。写一个可整体重置的表单状态，确保外部引用不会误用旧对象。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/reactivity-fundamentals.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[11 v-model：输入状态与双向绑定契约](../01-基础与模板/11-表单绑定v-model.md)

下一课：[13 reactive：代理对象与状态所有权](13-reactive.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
