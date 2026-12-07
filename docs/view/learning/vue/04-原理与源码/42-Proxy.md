---
title: "Proxy：响应式拦截的基础"
description: "理解对象代理可拦截操作与不变量，区分教学代理和完整 Vue 响应式。"
track: vue
stage: "04-原理与源码"
order: 42
date: 2026-12-04
sources:
  - https://vuejs.org/guide/extras/reactivity-in-depth.html
  - https://vuejs.org/guide/essentials/reactivity-fundamentals.html
---

# Proxy：响应式拦截的基础

<MechanismDiagram id="javascript-proxy-reflect-receiver" title="Proxy 与 Reflect：把 receiver 传到底" />

**读图：** 左列从代理属性访问进入 get/set trap，trap 可以观察操作，却仍要遵守对象不变量。横向箭头把操作转交 Reflect，并保留 receiver；当目标或原型上命中访问器时，getter/setter 的 this 才与原来的接收者保持关联。直接写 target[key] 可能使 getter 内部读取绕过代理。右列最后说明结果仍可能是失败或异常，Reflect 并不是忽略只读规则的后门。

## 目标与前置

理解对象代理可拦截操作与不变量，区分教学代理和完整 Vue 响应式。

前置：[41 环境变量与构建：模式、公开配置与部署](../03-生态与工程/41-环境变量与构建.md)；能读 JavaScript 对象、数组与函数。

## 拦截对象操作

Proxy 包装目标对象，通过 handler 拦截 get、set、has、deleteProperty、ownKeys 等操作。Vue 3 对普通对象响应式以代理为基础，但真实系统还有集合、数组、只读、浅层、缓存与依赖管理。只写 get 打日志不能称实现 Vue；本课先理解拦截机制，后面 track/trigger 独立讲。

代理与原对象身份不同，操作原对象不会经过代理 handler。因此用户代码应持续使用代理，原始引用混用会让通知缺失。嵌套对象不是 JavaScript 自动递归代理，框架需要在读取或转换时处理，并缓存原对象到代理映射，避免每次读取生成新身份。

set trap 返回布尔表示操作是否成功，严格模式下违反规则可抛错；不能总返回 true 忽略不可写属性等不变量。数组长度、索引新增删除与对象枚举有不同依赖，完整实现要区分操作类型。Map/Set 内部槽也需要专门适配，不是套普通 get 就全能。

## 边界与设计

代理能观察访问，不知道业务含义。设置 role=admin 不证明授权，读取秘密仍是数据暴露，Proxy 不是安全沙箱。它也不自动追踪异步语义或外部变量，只有经过拦截的操作可被系统利用。内部代理不能取代公共状态接口设计。

教学实现应列省略项，测试基础读取、写入、原始绕过与嵌套。若用 getter，接收者语义还涉及 Reflect，下一课解释。理解这些边界能避免调试时把所有不更新都怪成框架 bug，先查是不是走了错误对象或断开的引用。

## 机制与设计

### 身份缓存

同一原对象应获得稳定代理，WeakMap 避免无必要强引用。嵌套转换也需缓存，不然对象比较和依赖 key 变得混乱。

### 操作类型

新增、修改、删除和枚举影响不同依赖。简单 set 触发所有函数能演示，但会过度更新，也处理不了完整数组与集合语义。

## 深入设计与验证

### 枚举与数组边界

Object.keys 关注键集合，修改已有值不一定改变键集合，新增和删除却会。数组索引写入还可能改变 length，截断 length 会使多个索引失效；只在 set 里通知当前 key 无法覆盖。设计依赖类型时先列语言操作，再针对每种建立断言，而不是见不更新就通知全部。

### 原生对象限制

某些内建对象依赖内部槽，方法的 this 需要真实接收者，普通代理转发会失败。Map 和 Set 需要专门工具方法包装，日期和第三方类也应谨慎。Vue 的 markRaw 与浅层 API 是明确退出深代理的工具，选用后要自己管理通知边界。

### 教学实现的责任

原理代码的价值是解释一个机制，而不是用更少行数证明替代框架。列支持对象、操作、清理与错误范围，测试省略边界；业务继续使用受维护实现，避免将实验放生产造成难追踪问题。

## 核心边界再验证

### 代理撤销与外部引用

Proxy.revocable 展示代理能力也有寿命，撤销后访问会抛错；普通 Vue reactive 并不按组件卸载自动撤销所有外部代理引用。若模块长期保存组件状态，实例卸载也可能仍被引用。资源所有权和引用释放要由应用设计，不能把 WeakMap 这一个词当成没有内存泄漏的证明。

### 性能测量

深代理的实际开销与访问模式、对象规模和变更频率相关。不要用一次空循环证明框架慢，也不要为省代理直接绕回原对象造成通知缺失。先构造真实数据操作，再比较浅层不可变替换与深层更新，并同时检查正确性。

## 完整最小示例

代理记录读写，原对象直接写不会进入记录。

保存在 examples/vue-workbench/lessons/lesson_42.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_42.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
const target = { count: 1 }
const events = []
const proxy = new Proxy(target, { get(object, key, receiver) { events.push(['get', key]); return Reflect.get(object, key, receiver) }, set(object, key, value, receiver) { events.push(['set', key]); return Reflect.set(object, key, value, receiver) } })
proxy.count = 2
assert.equal(proxy.count, 2)
const before = events.length
target.count = 3
assert.equal(events.length, before)
console.log(events)
```

### 输入与可观察结果

记录代理 set/get，原对象修改不新增记录。

最后 target 三实际可由 proxy 读取，但没有自动通知；访问与通知不同。完整 Vue 维护依赖并按变化触发，不是仅记录日志。

## 常见故障与边界

认为嵌套自动代理、混用原对象、set 总成功、普通 handler 包 Map 都会出错。Proxy 不保护权限。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

添加 delete 与 ownKeys 记录，测试枚举和删除。写出该教学模型未覆盖的数组、集合、只读和清理能力，不冒充源码。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/extras/reactivity-in-depth.html)
- [官方参考 2](https://vuejs.org/guide/essentials/reactivity-fundamentals.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[41 环境变量与构建：模式、公开配置与部署](../03-生态与工程/41-环境变量与构建.md)

下一课：[43 Reflect：转发操作与 Receiver](43-Reflect.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
