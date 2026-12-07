---
title: "Pinia：共享状态、Getter 与 Action"
description: "用明确 store 管跨组件状态，理解解构、持久化和请求隔离。"
track: vue
stage: "03-生态与工程"
order: 29
date: 2026-12-04
sources:
  - https://pinia.vuejs.org/core-concepts/
  - https://vuejs.org/guide/reusability/composables.html
---

# Pinia：共享状态、Getter 与 Action

<MechanismDiagram id="vue-pinia-instance-ownership" title="Pinia：共享状态属于哪一个实例" />

**读图：** 左侧在应用或请求开始时创建 Pinia，组件和组件外的守卫显式进入相应实例，才能访问预期的一组 store。右侧每个 store 以 state 为源、getter派生、action编排变化；storeToRefs保留状态连接，不能用普通解构制造静态副本。SSR的不同请求应使用不同实例，模块单例跨用户共享会泄漏状态。异步action也没有自动事务，结果提交前仍要确认任务身份、主体和版本。

## 目标与前置

用明确 store 管跨组件状态，理解解构、持久化和请求隔离。

前置：[28 路由守卫：导航条件与权限时效](28-路由守卫.md)；能读 JavaScript 对象、数组与函数。

## 共享状态需要公共业务入口

Pinia 管跨组件使用的状态，不是所有 ref 都必须搬进去。页面局部输入留组件，多个页面共享会话、偏好或领域缓存适合 store。state 存源数据，getter 派生，action 表达业务变化与异步流程。把所有后端响应丢进一个巨大 store，会增加耦合和陈旧数据问题。

setup store 用 ref、computed 和函数定义，options store 用 state、getters、actions，选择一致风格即可。store 是响应式对象，直接解构 state/getter 可能丢关系，使用 storeToRefs；action 可直接取方法。不要用 toRefs 把所有成员无差别处理，Pinia 有自己的插件和属性语义。

action 不等于自动事务。多个异步请求可能竞争，需请求 ID、取消或版本，错误与 pending 明确。权限、输入校验和持久化都要自己设计，Pinia 不提供登录服务或安全存储。localStorage 插件也不让密钥安全，持久数据加载要校验格式、版本和失效。

## 应用与请求范围

每个应用创建 Pinia 实例，SSR 每请求隔离，不能跨用户共享同一 store。路由守卫在组件外使用时显式传 pinia，避免依赖初始化顺序。测试创建新的 Pinia，不让前一个用例状态污染后一个。退出登录清理用户相关 store、缓存和动态路由，不能只改一个 role。

Vuex 是历史项目常见方案，有不同 mutation/action 和模块约定；新 Vue 3 项目通常按需求选择 Pinia。迁移要保留业务行为和插件功能，不是替换导入名就结束。下面真实运行 Pinia 的独立实例，验证 getter 和 action。

## 机制与设计

### 来源与派生

store state 是共享源，getter 是计算值。不要为完成数量再存一份计数，用 getter 避免添加删除漏同步。

### 解构与测试

storeToRefs 保留读取连接，action 作为方法有绑定。测试每例新实例，异步 action 断言错误与清理，不只成功值。

## 深入设计与验证

### Store 与服务层

Store 可以编排请求，但具体 HTTP、解析和认证最好放服务层，便于替换与测试。Action 调用服务，维护 pending、error 和当前请求版本，再提交经过验证的数据。不要把每个接口字段都平铺全局，也不要让服务直接引用任意 store 造成循环依赖。

### 持久化的载入协议

存储内容是外部输入，先检查 schema_version、主体和过期，再写入 store。解析失败保留可见错误和受控默认，不能把损坏旧值自动覆盖而丢用户数据。退出后清理用户范围缓存，偏好与会话分开；插件只是搬运数据，不提供保密或正确性。

### 多实例验证

测试创建两份 Pinia，同名 store 在不同实例应不共享用户状态。SSR 同样每请求独立，不用全局 activePinia 偶然指向最近请求。组件外调用显式传实例，减少初始化顺序导致的隐性错误。

## 核心边界再验证

### 异步 Action 的竞态协议

Action 开始保存 requestVersion，响应成功、失败和 finally 都检查它是否仍是当前请求。否则旧请求的错误可能覆盖新成功，旧 finally 也可能提前关闭新加载状态。测试故意安排旧慢新快，不能只测单次请求。真正写操作还需幂等键，不用请求序号冒充服务端防重。

### 状态恢复与插件

插件可追加属性、持久化或日志，但必须说明与 storeToRefs、SSR 及清理的交互。恢复数据先校验主体、版本和字段，不能将旧管理员权限缓存当当前授权。迁移失败保留诊断，不静默降级成空状态再覆盖存储；这会让用户丢失可恢复数据。

### Store 拆分

按领域与生命周期拆，不按每个字段建一个 store。互相调用可能产生初始化环，公共规则提纯函数或服务，避免两个 store 在定义阶段读取对方。共享数据有一个权威来源，跨 store 派生尽量计算，不用双 watch 维持副本。

## 完整最小示例

独立 Pinia store 动作更新 getter，解构仍响应。

保存在 examples/vue-workbench/lessons/lesson_29.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_29.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { createPinia, defineStore, storeToRefs } from 'pinia'
const useCounter = defineStore('lesson-counter', { state: () => ({ count: 0 }), getters: { doubled: state => state.count * 2 }, actions: { increment() { this.count++ } } })
const store = useCounter(createPinia())
const { count, doubled } = storeToRefs(store)
store.increment()
assert.equal(count.value, 1)
assert.equal(doubled.value, 2)
console.log(count.value, doubled.value)
```

### 输入与可观察结果

输出一、二；真实 Pinia API，不涉及浏览器持久化。

实例显式传入，测试不依赖全局 activePinia。工作台 session store 用同样原则驱动权限。

## 常见故障与边界

直接解构丢关系、持久化旧格式、异步竞争和 SSR 单例污染。Pinia 不保证 API 权限，也不自动安全保存凭据。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

为任务列表建 getter 与 action，测试错误请求不覆盖新数据。添加退出清理方案，列出 store、路由与缓存哪些要清。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://pinia.vuejs.org/core-concepts/)
- [官方参考 2](https://vuejs.org/guide/reusability/composables.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[28 路由守卫：导航条件与权限时效](28-路由守卫.md)

下一课：[30 异步组件：加载、失败与重试](30-异步组件.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
