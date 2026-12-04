---
title: Express 异步与错误：返回的 Promise 和回调边界
description: 按 Express5 实际行为区分自动转交的Promise拒绝、需要next的回调与脱链任务，统一受控失败响应。
track: nest
stage: 09-HTTP框架与模块基础
order: 55
date: 2026-12-04
sources:
  - https://expressjs.com/en/guide/error-handling.html
  - https://expressjs.com/en/guide/migrating-5.html
---

# Express 异步与错误：返回的 Promise 和回调边界

## 不同错误发生在不同控制边界

前置是 Promise、async/await 和 next。目标是准确说明 Express5 能自动转交哪一种失败，哪些异步回调仍需要显式接入错误链。不要套用“所有 async 必须包同一层”的旧口诀，也不要反过来认为写了 async 就能捕获整个进程未来发生的一切异常。

同步处理器在框架调用期间抛错，可以进入错误处理。Express5 对路由或中间件返回的 Promise 进行处理，返回 Promise 的拒绝会转交 next。因此 async 函数里 await 后 throw 能由错误中间件处理。这个行为与版本相关，本包固定 Express5.3.0，读旧版本教程时必须先确认适用版本。

## 返回的任务与脱链任务

框架能观察的是处理函数返回的那条完成关系。若你调用一个异步函数却不 await、不 return，它失败时可能已脱离请求链；setTimeout 和其他回调中稍后 throw，也不会因为外层处理器曾被 Express 调用就自然回到错误链。需要把回调错误交给 next，或把工作转换为可等待的 Promise 并正确返回。

```ts
app.get('/async-failure', async () => {
  await Promise.resolve()
  throw new Error('private_failure_detail')
})
app.get('/callback-failure', (_request, _response, next) => {
  setImmediate(() => { next(new Error('callback_failure')) })
})
```

这两条实际路由都失败，但接入方式不同。前者由返回的 Promise 建立关系，后者显式调用 next。实验不通过故意制造进程未捕获异常来证明教学结论，因为那会使后续断言失去稳定服务；可在隔离短脚本理解脱链拒绝，正式服务器应有明确任务拥有者和失败记录。

## 错误处理器的位置与签名

错误中间件保留四个参数并在正常路由之后注册。即使某参数暂时不用，也不要删成普通三参数中间件。处理时先判断响应头是否已发送，已经开始的响应不能随意改成另一份 JSON。流式场景尤其要设计结束或断开策略，不能“捕获了错误”就认为客户端拿到完整成功结果。

```ts
const errors: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) { next(error); return }
  const candidate = typeof error === 'object' && error !== null && 'status' in error
    ? error.status : undefined
  const status = candidate === 400 || candidate === 413 ? candidate : 500
  response.status(status).json({ error: status === 500 ? 'internal_error'
    : status === 413 ? 'body_too_large' : 'invalid_json' })
}
app.use(errors)
```

包内只公开受控错误标识，不把堆栈、内部路径或私有失败详情返回用户。这里白名单识别正文解析相关状态；真实业务还应定义自己的公开错误类型，不要把外部输入的 status 当成任意 HTTP 状态。内部日志可用请求 ID 关联原因，但同样要脱敏。

## 完整运行和预期

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build` 后，执行 `node lessons/lesson-04.mjs`。观察脚本如下，两个失败之后还检查服务继续可用。

```js
import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  for (const route of ['async-failure', 'callback-failure']) {
    const response = await fetch(`${base}/${route}`)
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { error: 'internal_error' })
  }
  assert.equal((await fetch(`${base}/health`)).status, 200)
  console.log('returned promise and callback error paths both reached error middleware')
})
```

预期两次都是受控 500，随后健康检查成功。HTTP500不是测试失败；当它是故意制造且被正确映射的结果时，断言应该通过。反而若为了“测试绿”把所有异常都返回 200，就破坏了接口契约，前端也无法区分失败。

## 失败之后还需要处理资源

错误链最好保留原始原因供内部诊断，同时给客户端稳定的公开标识。只输出一句未知错误会丢失定位证据，直接返回全部堆栈又会暴露内部信息；用请求标识关联两者，而不是在两种极端之间选择。

捕获异常不会自动回滚已经写入的文件，也不能撤销已发送的邮件。请求取消、事务结束和后台任务是独立问题。对异步任务使用 finally 清理锁和监听器，对网络设置预算；重试必须判断幂等语义，不能看到 500 就自动重复创建订单。错误链只决定如何传播与表达失败，不会自动形成业务补偿。

练习写一个返回 Promise.reject 的路由，预测 Express5 行为；再把它故意脱链，解释框架为何不能观察，恢复正确实现后才运行服务。验收覆盖同步失败、返回拒绝、回调 next(error)、已发送响应四种情况，并明确每种的资源拥有者。参考：[Express5 错误处理](https://expressjs.com/en/guide/error-handling.html)。

[上一课](./03-Express中间件.md) · [下一课](./05-Fastify是什么.md) · [阶段目录](./index.md)
