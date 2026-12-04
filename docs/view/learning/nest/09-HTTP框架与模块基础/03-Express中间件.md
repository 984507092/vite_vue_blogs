---
title: Express 中间件：注册顺序、继续与结束
description: 用请求标识串起处理中间步骤，区分next、提前响应、错误转交与请求独有状态。
track: nest
stage: 09-HTTP框架与模块基础
order: 54
date: 2026-12-04
sources:
  - https://expressjs.com/en/guide/using-middleware.html
  - https://expressjs.com/en/guide/writing-middleware.html
---

# Express 中间件：注册顺序、继续与结束

## 一条请求怎样经过多个函数

前置是 Express 路由与函数调用。目标是掌握处理链的控制权：完成自己的工作后继续、直接响应结束，或者把失败交给错误处理。中间件接收 request、response、next，可以匹配整个应用或某个路径前缀。它不是每个函数自动执行的特殊语法，只有注册到当前请求能经过的位置才会运行。

Express 按注册顺序推进匹配处理。正文解析器注册在读取 body 的路由之后，后者就不能期待之前已经解析；未知路由的终结响应放在所有路由之前，也可能让后面的正常入口永远没有机会。所谓“中间件不生效”常是范围或顺序问题，应先画注册顺序，而不是继续添加同名函数。

## next 表达移交，不表达等待

调用 next 表示交给后续处理，不是一个能够等待整条请求完成的 Promise。若既不 next 也不发送响应，请求会停住；若发送后还继续，后续又写响应就可能报头部已经发送。每个分支要明确到底谁拥有响应结束责任。需要测完整响应耗时时，应观察 finish、close 等生命周期，不能在 next 之后直接相减就当网络完成时间。

next(error) 则进入错误链，是另一种移交。它与普通继续不同，也不同于给响应写一个 error 字段后仍使用成功状态。本课先验证正常顺序，下一课再解释同步、返回 Promise 和回调错误的差异。不要在中间件启动一个没人等待的异步任务，再期待处理链替它接住未来的失败。

## 请求独有的标识与状态

包内中间件把内部追踪标识和步骤数组放在 response.locals，二者只用于本次响应。没有用模块顶层 currentTrace 保存最近一次请求。后者即使在单线程 JavaScript 中也会在 await 间互相覆盖；请求数据放在哪里，决定了它是否会被其他请求看到。

```ts
app.use((_request, response, next) => {
  response.locals.trace = randomUUID()
  response.locals.steps = ['trace']
  response.setHeader('x-trace-id', response.locals.trace)
  next()
})
app.get('/trace', (_request, response) => {
  response.locals.steps.push('route')
  response.json({ trace: response.locals.trace, steps: response.locals.steps })
})
```

完整导入和应用在实验包 src/express-app.ts。客户端发送的同名头部不会覆盖服务端标识。若需要接收上游追踪 ID，必须定义允许来源、格式与长度，区分上游值和内部值；追踪 ID 不是用户身份、权限票据或业务幂等凭证，不能因为格式像 UUID 就予以信任。

## 真实请求验证全部代码

下载 [实验包](/learning/http-frameworks-lab.zip)，执行 `npm ci`、`npm run build`，再运行 `node lessons/lesson-03.mjs`。脚本全文如下；support 只封装监听关闭，不模拟请求对象。

```js
import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  const response = await fetch(`${base}/trace`, { headers: { 'x-trace-id': 'forged' } })
  const body = await response.json()
  assert.equal(body.trace, response.headers.get('x-trace-id'))
  assert.notEqual(body.trace, 'forged')
  assert.deepEqual(body.steps, ['trace', 'route'])
  console.log(body.steps)
})
```

预期步骤为 trace、route，响应头和正文包含同一个新标识，而不是 forged。这里验证了顺序与数据来源，没有验证用户认证。终端输出具体标识每次不同是正确现象，不应把它硬编码到断言；关系稳定比固定随机值更有意义。

## 设计范围与排错顺序

认证、日志、正文解析与限流都可能通过中间件组织，但不要因此写成一个大函数。按职责拆分后，分别说明哪些路径需要它、失败时谁响应、日志如何关联。处理器特定权限在 Nest 中常由 Guard 更明确表达；直接把全部请求都加一个角色头部检查，不会形成可靠授权。

中间件不应长期保存完整 request 或 response，它们可能引用连接、大正文与敏感头部。日志只记录必要的脱敏信息，不把 Authorization、Cookie 和输入全文堆进全局数组。关闭客户端、解析失败和处理器抛错时，也要检查监听器和计数是否释放，而不是只测成功路径。

练习增加一个只匹配 /items 的步骤，证明 /health 不经过它；再在隔离副本中故意省略 next，确认请求为何挂起后立即恢复。验收给出匹配范围、正常顺序、提前结束与错误移交三种分支图，并说明请求独有状态为何不能放在共享字段。参考：[使用中间件](https://expressjs.com/en/guide/using-middleware.html)。

[上一课](./02-Express服务与路由.md) · [下一课](./04-Express异步与错误.md) · [阶段目录](./index.md)
