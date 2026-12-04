---
title: Express 是什么：Node HTTP 应用与处理链
description: 分清语言、运行时、HTTP服务器和框架，用真实请求认识 Express 应用的职责与边界。
track: nest
stage: 09-HTTP框架与模块基础
order: 52
date: 2026-12-04
sources:
  - https://expressjs.com/en/starter/hello-world.html
  - https://expressjs.com/en/guide/using-middleware.html
---

# Express 是什么：Node HTTP 应用与处理链

## 先确定它解决哪一层问题

前置是 JavaScript 函数、模块与最基本的 HTTP 请求。目标是解释浏览器发送请求后，Express 在 Node 服务中做了哪些事，并运行第一个可重复验证的应用。Express 是 Node 生态的 Web 框架，不是 JavaScript 语言、运行时、数据库或前端组件库。Node 提供网络服务能力，Express 在其上组织路由、中间件和响应操作。

原生 node:http 已经能监听端口、读取请求并写响应。随着路径、方法、参数和错误分支增加，所有逻辑放进一个监听回调会越来越难维护。Express 提供应用对象、路由匹配与有序处理链，让你按规则拆分处理函数。框架减少组织代码的成本，不会凭空增加业务规则，也不会根据路径名猜出谁有权读取数据。

## 应用对象与监听服务器

调用 express() 创建的是应用处理器。注册 app.get 等规则后，app.listen 才建立可接收网络连接的服务。创建应用和监听分开，测试就可以使用随机端口，避免多个实验争抢固定端口；关闭服务还要持有监听返回的 server。仅成功 import express 不能证明服务器已接收请求，仅看到监听日志也不能证明路由行为正确。

一次请求包含方法、目标地址、头部和可能存在的正文。框架选择匹配的处理链，处理器决定状态码和响应体。GET 与 POST 即使路径相同，也是不同入口；没有匹配应返回明确的未知路由结果。响应是一项有结束状态的操作，不能先发送 JSON 后又把同一次请求交给另一个发送器继续处理。

## 最小应用的完整写法

下载 [实验包](/learning/http-frameworks-lab.zip)，在根目录 npm ci，依赖固定 Express 5.3.0 与 Node 24。下面可以保存为 hello.mjs 后直接运行；退出用 Ctrl+C。

```js
import express from 'express'
const app = express()
app.get('/health', (_request, response) => {
  response.json({ framework: 'express', ok: true })
})
const server = app.listen(3545, '127.0.0.1', () => {
  console.log('http://127.0.0.1:3545/health')
})
process.once('SIGINT', () => server.close())
```

浏览器或 HTTP 客户端访问 /health，应得到 JSON 与成功状态。监听在环回地址表示只供本机学习，不是对整个局域网开放。端口占用属于操作系统资源问题，不应通过随意杀死所有 Node 进程解决；先确认自己启动的进程与端口，再更换端口或正常关闭。

## 用断言完成可复现验收

同包 src/express-app.ts 是带错误链的完整版本。执行 `npm run build` 后运行 `node lessons/lesson-01.mjs`；下面就是该观察脚本的全部代码，support 仅负责真实监听与关闭，应用实现不被替换。

```js
import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  const response = await fetch(`${base}/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { framework: 'express', ok: true })
  console.log('Express application handled a real HTTP request')
})
```

这比直接调用处理函数多验证了 HTTP 监听、路由和 JSON 响应。它仍不是代理、TLS、真实用户身份或生产负载测试。测试结束关闭监听，不需要长期运行一个开发服务；如果进程不退出，检查未关闭的服务器、计时器或连接，而不是把它当成框架正常驻留。

## 什么时候选择与不选择

需要直接控制处理链、接入已有 Express 中间件，或学习 Node Web 服务时，Express 很合适。需要更强的模块与 DI 约束时，可以在 Nest 中使用 ExpressAdapter；需要不同 schema 与插件组织方式时，可学习 Fastify。库的选择不应根据一次微型接口的毫秒数定论，团队熟悉度、扩展生态和故障定位成本同样重要。

Express 不自动提供运行时 DTO 校验、数据库事务和账号体系。TypeScript 给 request.body 标类型，也不会让外部 JSON 自动变成可信对象。先认识框架只负责一部分协议处理，后续再分别建立字节上限、数据验证与资源授权，避免把“框架能跑”误写成“系统已经安全完整”。

练习增加一个不同路径的只读 JSON 接口，分别请求正确与不存在路径，记录状态、Content-Type 和正文。验收能画出 Node 监听、Express 应用和处理器之间的关系，写出关闭方法，并说明当前例子没有实现哪些业务。参考：[Express 入门](https://expressjs.com/en/starter/hello-world.html)。

[上一课](../01-环境与基础/06-Module与依赖组织.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./02-Express服务与路由.md)
