---
title: "SSR：服务端渲染、水合与请求隔离"
description: "理解 HTML 生成与客户端接管，防跨请求状态泄露和水合不一致。"
track: vue
stage: "05-高级与架构"
order: 54
date: 2026-12-04
sources:
  - https://vuejs.org/guide/scaling-up/ssr.html
  - https://vuejs.org/guide/extras/rendering-mechanism.html
---

# SSR：服务端渲染、水合与请求隔离

<MechanismDiagram id="vue-pinia-instance-ownership" title="Pinia：共享状态属于哪一个实例" />

**读图：** 左侧在应用或请求开始时创建 Pinia，组件和组件外的守卫显式进入相应实例，才能访问预期的一组 store。右侧每个 store 以 state 为源、getter派生、action编排变化；storeToRefs保留状态连接，不能用普通解构制造静态副本。SSR的不同请求应使用不同实例，模块单例跨用户共享会泄漏状态。异步action也没有自动事务，结果提交前仍要确认任务身份、主体和版本。

<MechanismDiagram id="engineering-render-times" title="SSR、SSG与水合：生成时点和接管边界" />

**读图：** 左列在每次请求中建立独立状态并渲染HTML，右列在构建时枚举路由和固定数据生成文件。两边最终都可能发送已有内容与相同初始状态，浏览器使用匹配客户端代码水合并绑定事件。箭头表示数据与产物路径，不表示SSR/SSG自动持久化交互，也不表示静态页没有客户端代码。

## 目标与前置

理解 HTML 生成与客户端接管，防跨请求状态泄露和水合不一致。

前置：[53 懒加载：路由、组件与资源边界](53-懒加载策略.md)；能读 JavaScript 对象、数组与函数。

## 服务器先生成 HTML

SSR 在服务端运行组件渲染得到 HTML，浏览器先显示，再由客户端水合建立事件和响应式连接。它可能改善内容首屏与可索引性，但增加服务器运行、缓存和双端代码复杂度。不是所有页面都需要 SSR，后台登录后应用常可纯客户端；选型看内容、交互与部署要求。

服务端没有 window、document 和浏览器存储，浏览器逻辑放挂载后或明确环境分支。setup 会在服务端执行，onMounted 不会。每请求创建应用、Router 和 Pinia，用户状态不能模块单例共享，否则一个用户数据可能进入另一个响应。请求上下文通过参数或注入传递，避免全局可变变量。

水合要求两端初始结构与数据一致。随机数、当前时间、本地时区和仅客户端可见条件会产生不匹配。服务端数据序列化传客户端要防注入与秘密泄露，不能直接把用户文本拼进 script。成熟框架提供更多处理，但仍需理解公开数据范围与缓存隔离。

## 运维与缓存

SSR 响应可能包含用户数据，CDN 缓存键与 headers 要谨慎，不能把登录页响应当公共 HTML 缓存。错误应有状态码与可用页面，服务器渲染成功不代表客户端资源可加载。流式 SSR、预取和 hydration 性能有额外边界，先做最小确定流程。

下面使用真实 server-renderer 在 Node 输出 HTML，不启动 HTTP 服务，不执行客户端水合。它能证明渲染接口可用，不能证明完整 SSR 部署已验收。完整应用建议使用维护良好的 SSR 框架或严格实现双端契约。

## 机制与设计

### 双端代码

服务端可渲染逻辑与浏览器副作用分离，同一组件要确定性初始输出。不要用 typeof window 随意改变根结构，可能造成水合差异。

### 请求隔离

每请求创建状态，公共只读配置可共享，用户可变状态不可共享。缓存明确主体与版本，权限变化不能继续返回旧 HTML。

## 完整最小示例

真实 SSR 输出带转义文本的组件。

保存在 examples/vue-workbench/lessons/lesson_54.mjs。进入 examples/vue-workbench 安装依赖后，执行 node lessons/lesson_54.mjs，断言检查实际行为。

```js
import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
function createRequestApp(name) { return createSSRApp({ render: () => h('h1', 'Hello ' + name) }) }
const first = await renderToString(createRequestApp('<Alice>'))
const second = await renderToString(createRequestApp('Bob'))
assert(first.includes('&lt;Alice&gt;'))
assert(second.includes('Bob'))
console.log(first)
```

### 输入与可观察结果

HTML 将 Alice 尖括号转义，第二请求独立显示 Bob。

文本 h 自动转义，不代表任意脚本序列化安全。没有 HTTP、客户端 bundle 与水合，报告范围仅 Node SSR。

## 常见故障与边界

模块用户单例、服务端访问 DOM、随机初值、公共缓存泄露用户 HTML。SSR 不自动解决认证和 SEO 所有问题。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

两请求使用不同 Pinia 实例验证不串数据。设计服务端数据序列化与客户端初值，测试时区与随机值导致的不匹配并修复。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/scaling-up/ssr.html)
- [官方参考 2](https://vuejs.org/guide/extras/rendering-mechanism.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[53 懒加载：路由、组件与资源边界](53-懒加载策略.md)

下一课：[55 SSG：静态生成、内容更新与交付](55-SSG.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
