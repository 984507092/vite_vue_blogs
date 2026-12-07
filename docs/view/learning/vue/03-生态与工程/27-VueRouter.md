---
title: "Vue Router：路由记录、参数与导航"
description: "建立路由与页面映射，理解 URL、组件复用和历史模式。"
track: vue
stage: "03-生态与工程"
order: 27
date: 2026-12-04
sources:
  - https://router.vuejs.org/guide/
---

# Vue Router：路由记录、参数与导航

<MechanismDiagram id="vue-router-guard-dynamic-rematch" title="路由守卫：进入决策与动态重匹配" />

**读图：** 左列从目标地址进入路由匹配与守卫，身份、权限或依赖未就绪时，可以取消、重定向或等待。右列是动态注册分支：先按可信权限快照登记允许路由，再明确重新导航到目标，使匹配器使用新表；单纯 addRoute 不等于当前已匹配结果自动更新。守卫只控制前端体验，每个服务端资源仍要独立授权；撤权时要处理已打开页面、缓存与进行中的请求。

## 目标与前置

建立路由与页面映射，理解 URL、组件复用和历史模式。

前置：[26 provide 与 inject：依赖注入和所有权](../02-响应式与组件/26-ProvideInject.md)；能读 JavaScript 对象、数组与函数。

## URL 是可分享的应用状态

路由把地址映射到页面组件，让刷新、返回和分享有明确含义。Vue Router 是 Vue 生态独立库，组件局部状态不会自动进入地址；需要恢复的筛选可放 query，资源身份放 params，敏感凭据不能放 URL。路由状态与业务数据分开，地址可用不代表资源存在或当前用户有权读取。

路由记录包含 path、component、name、children 和 meta 等。具名导航比手拼字符串更易维护，动态参数变化时组件可能复用，mounted 不一定重跑。请求应监听具体参数或使用路由更新机制，取消旧请求防晚到覆盖。不要把整个 route 对象深监听，精确依赖更清楚。

history 模式需要服务器对应用路径回退到入口，hash 模式路由在井号后，部署简单但 URL 形式不同。本工作台用 hash，静态托管无需额外 SPA 回退；它不是所有产品的默认选择。base 与部署子目录一致，资源路径和 Router base 都需验证，不能只在首页测试。

## 嵌套路由与失败

RouterView 表达子路由出口，RouterLink 提供导航语义与可访问链接。菜单可来自允许路由，但不是所有记录都应显示，例如详情页和禁止页。未匹配路径有明确兜底，加载失败有错误处理；懒组件 chunk 失败也可能由旧缓存和部署版本不一致导致。

路由导航是异步过程，测试 await router.push 与 isReady，再断言当前路径。浏览器 URL 变了不表示数据已加载完成，页面应独立显示加载、空态和失败。路由守卫管导航，后端仍管资源授权，下一课单独讲。

## 机制与设计

### 参数复用

同组件不同 ID 可能复用实例，生命周期并非每次导航重建。将请求依赖写成 route.params.id，避免旧资源内容残留。

### 导航与数据

导航成功和业务查询成功分开。不要把错误页当权限确认，也不要将服务端 404 自动改为成功空数据，保持语义。

## 完整最小示例

内存历史运行路由导航，无需浏览器。

保存在 examples/vue-workbench/lessons/lesson_27.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_27.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
const Page = { render: () => null }
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Page }, { path: '/users/:id', name: 'user', component: Page }] })
await router.push({ name: 'user', params: { id: '42' }, query: { tab: 'profile' } })
await router.isReady()
assert.equal(router.currentRoute.value.params.id, '42')
assert.equal(router.currentRoute.value.query.tab, 'profile')
console.log(router.currentRoute.value.fullPath)
```

### 输入与可观察结果

地址为 /users/42?tab=profile，参数和查询可独立读取。

内存历史验证匹配和导航，不验证浏览器返回、服务器回退或页面布局。真实部署仍需目标路径刷新测试。

## 常见故障与边界

参数变了 mounted 不重跑、路径手拼编码错、服务器无回退、base 不匹配都常见。URL 不能保存秘密，菜单隐藏不是授权。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

加入嵌套路由与未匹配页，测试参数变化时旧请求被取消。分别写 hash 与 history 部署要求，记录刷新详情页实际结果。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://router.vuejs.org/guide/)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[26 provide 与 inject：依赖注入和所有权](../02-响应式与组件/26-ProvideInject.md)

下一课：[28 路由守卫：导航条件与权限时效](28-路由守卫.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
