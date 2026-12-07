---
title: "Reflect：转发操作与 Receiver"
description: "理解 Reflect 与 Proxy 配合时的 this 和原型链语义。"
track: vue
stage: "04-原理与源码"
order: 43
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/reactivity-in-depth.html
---

# Reflect：转发操作与 Receiver

<MechanismDiagram id="javascript-proxy-reflect-receiver" title="Proxy 与 Reflect：把 receiver 传到底" />

**读图：** 左列从代理属性访问进入 get/set trap，trap 可以观察操作，却仍要遵守对象不变量。横向箭头把操作转交 Reflect，并保留 receiver；当目标或原型上命中访问器时，getter/setter 的 this 才与原来的接收者保持关联。直接写 target[key] 可能使 getter 内部读取绕过代理。右列最后说明结果仍可能是失败或异常，Reflect 并不是忽略只读规则的后门。

## 目标与前置

理解 Reflect 与 Proxy 配合时的 this 和原型链语义。

前置：[42 Proxy：响应式拦截的基础](42-Proxy.md)；能读 JavaScript 对象、数组与函数。

## 转发也要保留语言语义

Reflect 提供对应对象内部操作的方法，如 get、set、has 和 ownKeys。它让代理 trap 可以转发默认行为并取得明确返回，不必自己重写所有属性逻辑。Reflect 不是响应式系统，也不会自动收集依赖；它解决的是代理转发时保持 JavaScript 语义，Vue 在此基础上增加追踪。

关键参数 receiver 决定 getter 内部 this。直接 target[key] 会让 getter this 指向原对象，getter 再读其他属性可能绕过代理，依赖收集不完整。Reflect.get(target,key,receiver) 可以保留实际接收者，让 getter 内部读取继续经过代理。原型链访问也依赖这层语义，不能只用简单平面对象判断转发正确。

Reflect.set 返回是否成功，代理应尊重不可写属性与 setter。对象新增、原型设置和属性描述符都有语言不变量，不能为方便触发一律强写。触发前后比较真实值与操作结果，失败写入不应伪造成功通知。框架还需避免某些原型链场景重复触发。

## 从语言到框架

Vue 使用 Reflect 是实现选择与语义需求结合，公共 API 不要求用户手工调用它。原理学习要能解释为什么需要 receiver，而不是只背 get 中写 Reflect。getter、继承和代理多层组合是有意义的边界样本，比只测 count++ 更能发现问题。

下面 getter full 读取 first，代理用 receiver 转发，因此日志包含两次读取。对照改成 object[key]，内部 first 不再经代理，就能看到依赖缺失的根源。这个实验展示语言行为，不实现 Vue 完整继承处理。

## 机制与设计

### Receiver

读取请求的实际接收者参与 getter this，决定后续属性访问走哪里。代理透明转发应保留它，避免悄悄改变对象行为。

### 返回语义

Reflect.set 的布尔结果与赋值表达式返回值不同。trap 需要返回成功标记，严格模式失败可抛错；通知系统应基于真实成功。

## 深入设计与验证

### 原型链上的写入

当代理出现在原型链，receiver 可能不是 target 本身。setter 内 this 和属性最终落点影响触发次数；若每经过一层 trap 都触发，可能重复通知。先用继承对象最小例子观察属性究竟写在哪，再判断框架如何避免不该发生的更新，不要只看平面对象测试。

### 属性描述符与不变量

不可配置、不可写属性对 get/set 返回有语言要求。trap 随意返回不同值或声称成功可能直接抛 TypeError，错误不是 Vue 任性限制，而是 Proxy 必须尊重的语义。真实响应式实现需要在这些规则内工作，不能为了触发更新破坏底层对象。

### 验证 Receiver

为 getter 同时测试 target 访问、proxy 访问和继承访问，记录 this 与读取路径。将 Reflect 换成直接索引后比较依赖差异，能得到可复现原因；只背 Reflect 更优雅无法解释实际 bug。返回成功也与业务成功分开，属性写入完成不代表外部操作完成。

## 核心边界再验证

### Getter 的可观察副作用

Getter 可能执行任意代码，所以属性读取并不天然纯。响应式系统收集的是它真实访问的路径，业务仍应避免在 getter 中请求、写状态或依赖不稳定外部值。Reflect 保留语言语义，不会把一个有副作用的 getter 自动净化。测试中记录调用次数只用于观察，生产 getter 应保持可解释。

### Set 与描述符 API

Reflect.defineProperty、deleteProperty 和 setPrototypeOf 也有各自返回与约束。学习时将操作、输入、成功结果和异常列成表，区分返回 false 与抛异常，别用 catch 后总返回 true。框架通知必须依据真实成功，不能为了让界面更新声称写入完成。

### 为什么仍需框架

即使所有 Reflect 转发都正确，还没有依赖清理、调度、集合适配与组件生命周期。语言代理只是基础能力，组合成可靠系统需要更多不变量和测试。把这一层理解清楚，是阅读源码的入口，而不是自制替代框架的完整交付。

## 完整最小示例

getter 内部读取仍经过代理。

保存在 examples/vue-workbench/lessons/lesson_43.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_43.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const reads = []
const target = { first: 'Alice', get full() { return this.first + ' Chen' } }
const proxy = new Proxy(target, { get(object, key, receiver) { reads.push(key); return Reflect.get(object, key, receiver) } })
assert.equal(proxy.full, 'Alice Chen')
assert.deepEqual(reads, ['full', 'first'])
console.log(reads)
```

### 输入与可观察结果

日志 full、first，说明 getter 内 this 是代理接收者。

这解释框架为何不直接 target[key]。实际依赖追踪还需活动 effect、key 映射和清理，下一课展开。

## 常见故障与边界

把 Reflect 当自动响应式、忽略 receiver、失败 set 仍触发、原型链重复通知。语言语义测试不能代替完整框架测试。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

增加继承 getter 和 setter，对照有无 receiver。让不可写属性赋值失败，验证不会记录虚假业务成功。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/reactivity-in-depth.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[42 Proxy：响应式拦截的基础](42-Proxy.md)

下一课：[44 track：依赖收集与 Effect 清理](44-依赖收集track.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
