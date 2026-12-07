---
title: "trigger：变化分类与副作用调度"
description: "在真实变化后通知对应依赖，防止执行集合突变和无限反馈。"
track: vue
stage: "04-原理与源码"
order: 45
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/reactivity-in-depth.html
  - https://vuejs.org/api/reactivity-core.html
---

# trigger：变化分类与副作用调度

<MechanismDiagram id="vue-reactive-dependency-flow" title="Vue 响应式：读取依赖与写入通知" />

**读图：** 左列描述副作用执行期间的读取：通过代理访问属性，track 把当前副作用关联到对应目标与键。右列从代理写入开始，只有写入成功并符合变化语义才通知相关依赖，随后由调度策略安排执行。虚线返回重读过程，分支变化时依赖也要维护；trigger 不是直接修改 DOM 的同义词。

## 目标与前置

在真实变化后通知对应依赖，防止执行集合突变和无限反馈。

前置：[44 track：依赖收集与 Effect 清理](44-依赖收集track.md)；能读 JavaScript 对象、数组与函数。

## 写入不等于每次都重跑

trigger 根据目标、key 和操作类型找到相关 effect。修改同值通常无需通知，比较需要合适的相等语义；新增和删除还可能影响枚举，数组 length 影响索引，集合更新影响迭代。真实 Vue 有完整分类，最小示例只做普通属性，不能用一次 count 测试覆盖全部语言操作。

通知时不要直接遍历会被 effect 清理和重新加入的原集合，可能产生重复或无限循环。复制待执行集合或建立稳定队列，排除当前活动 effect 的不合法自触发。副作用执行与调度分开，scheduler 可以批处理；trigger 只说明依赖失效，不一定立刻改 DOM。

写入先通过 Reflect.set，失败不通知。比较旧值和新值时注意代理与原始值、原型链和 getter。业务事件可能同值发生多次，响应式状态不会替代事件日志；需要记录每次提交就在事件层做，别指望赋同值触发 watcher。

## 反馈循环与边界

effect 无条件修改自己依赖会形成循环，框架有保护但不能替代正确设计。computed getter 纯计算，外部副作用有清理和条件；多个 watcher 相互写入尤其难定位。把派生值改成 computed、统一状态来源，往往比增加延迟更有效。

下面将依赖收集与触发连成可跑最小模型，只有单个 effect 与一个属性。它展示通知机制，缺少分支清理、嵌套、集合和异步调度。使用生产代码应调用 Vue 公共 API，不把教材复制成自制框架。

## 机制与设计

### 稳定执行集

触发时复制 Set，防运行过程删除添加影响遍历。真实系统还按优先级和调度去重，不能简单认为复制就解决所有递归。

### 变化语义

Object.is 能处理 NaN 和负零等差异，但完整代理还需操作类型。通知与业务成功不同，工具写入外部系统有自己的确认。

## 深入设计与验证

### 操作分类的测试表

为已有属性改值、新增属性、删除属性、数组新增索引、截断长度和迭代分别写输入与受影响依赖。已有值变化不必重跑只枚举键的 effect，新增键需要；数组截断影响被移除索引。此表能揭示“所有写入触发所有函数”的过度更新，也能揭示只按 key 的漏通知。

### 当前 Effect 与递归

写入发生在 effect 内时，需要判断是否允许重新进入。无条件自写通常是设计错误，应改纯计算或事件动作；框架递归限制只是保护。多个 watcher 间接形成环时，日志带来源 key 和作业身份，最小化到两个状态更容易解释。

### 同值与事件

状态赋相同值可能不触发，但用户确实提交了两次。若要统计操作次数，在事件入口记录，不用触发器当审计；反过来一次事件也可能导致多个依赖更新，渲染次数不能当业务次数。

## 核心边界再验证

### 新旧值与代理归一

相等比较前要知道保存的是原始对象还是代理，避免同一业务对象的不同包装造成多余通知。另一方面，深字段变更与根引用不变是两个维度，浅层容器只按根替换通知。测试需要同时覆盖引用相等和内容变化，不以某个比较函数解决所有层次。

### 异常隔离

某个 effect 抛错时，其他依赖如何处理、活动上下文是否恢复、队列能否继续都需明确。不要直接 catch 后忽略，让状态处于一半更新而用户毫不知情。框架和应用错误边界有分工，最小模型可选择抛出，但要说明保证范围。

## 完整最小示例

最小代理收集并在值改变时重跑。

保存在 examples/vue-workbench/lessons/lesson_45.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_45.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
let active
const effects = new Set()
const raw = { count: 1 }
const state = new Proxy(raw, { get(target, key, receiver) { if (active) effects.add(active); return Reflect.get(target, key, receiver) }, set(target, key, value, receiver) { const old = target[key]; const ok = Reflect.set(target, key, value, receiver); if (ok && !Object.is(old, value)) for (const effect of new Set(effects)) effect(); return ok } })
let rendered
function run() { active = run; rendered = state.count * 2; active = undefined }
run()
state.count = 3
assert.equal(rendered, 6)
console.log(rendered)
```

### 输入与可观察结果

rendered 六，写入后最小 effect 重算。

示例故意只对一个集合，不区分 key；增加第二字段会过度触发。把限制写出来比宣称完整实现更准确。

## 常见故障与边界

直接遍历突变 Set、失败写也触发、无条件自写循环、忽略新增删除与数组。手写模型不是 Vue 源码兼容实现。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

接上上一课 target-key 映射，保证改 b 不触发只读 a 的 effect。测试同值、NaN、删除和自触发边界，记录尚未支持项。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/reactivity-in-depth.html)
- [官方参考 2](https://vuejs.org/api/reactivity-core.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[44 track：依赖收集与 Effect 清理](44-依赖收集track.md)

下一课：[46 VNode：界面描述与节点唯一性](46-VNode.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
