---
title: Fastify 是什么：Schema、Hook 与插件封装
description: 认识Node框架Fastify的路由schema、请求钩子和序列化，不把它与Python FastAPI或Nest混用。
track: nest
stage: 09-HTTP框架与模块基础
order: 56
date: 2026-12-04
sources:
  - https://fastify.dev/docs/latest/Guides/Getting-Started/
  - https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/
  - https://fastify.dev/docs/latest/Reference/Hooks/
---

# Fastify 是什么：Schema、Hook 与插件封装

## 定位与前置

前置是 HTTP、Promise 和 Express 路由。目标是认识 Fastify 自己的请求模型，而不是把 Express 的写法全部改一个库名。Fastify 是 Node Web 框架，使用 request、reply、路由 schema、hook 与插件组织功能；FastAPI 是 Python 框架，不是它的简称。Nest 可以通过 FastifyAdapter 接到 Fastify，但 Fastify 本身不要求使用 Nest 的 Controller 或 DI。

Fastify 强调按路由声明输入与输出结构，利用验证和序列化管线处理协议。它的性能定位不能被理解为“所有项目必然比另一框架快”，实际延迟可能主要在数据库或外部模型。选择时应考虑插件、输入策略、迁移成本与团队操作经验，再通过代表性请求量测，不拿一个空接口决定整个系统架构。

## Schema 与类型各自做什么

TypeScript 的 Body 泛型帮助编辑器和编译器理解处理器，但请求从网络进来时仍是未知字节。schema 才参与运行验证。实验要求正文对象只包含 title，title 是一到八十长度字符串，并配置不进行数字到文本的隐式转换、不静默移除额外字段。否则不同 AJV 默认选项可能让你以为无效输入“被拒绝”，实际却被转换或清洗后继续执行。

```ts
const app = fastify({
  logger: false, bodyLimit: 1024,
  ajv: { customOptions: { coerceTypes: false, removeAdditional: false } },
})
app.post<{ Body: { title: string } }>('/items', {
  schema: {
    body: {
      type: 'object', additionalProperties: false, required: ['title'],
      properties: { title: { type: 'string', minLength: 1, maxLength: 80 } },
    },
    response: { 201: {
      type: 'object', additionalProperties: false, required: ['id', 'title'],
      properties: { id: { type: 'integer' }, title: { type: 'string' } },
    } },
  },
}, async (request, reply) => {
  const title = request.body.title.trim()
  if (!title) return reply.code(400).send({ error: 'invalid_body' })
  return reply.code(201).send({ id: 1, title, internal: 'not_in_public_schema' })
})
```

完整导入与错误处理在包内 src/fastify-app.ts。输入 schema 不负责用户权限，输出 schema 也不是数据库脱敏策略的全部。这里 internal 被输出契约过滤，用于验证序列化；敏感数据最好在业务输出阶段就不进入公开对象，不能把一层过滤当成所有路径都安全的证据。

## Hook 与插件的范围

onRequest 等 hook 在明确生命周期执行，适合建立请求跟踪或做阶段相关工作。某些早期阶段还没有解析正文，不能在那里直接使用 body 并认为框架丢数据。异步 hook 与回调 hook 的完成方式要选择一致，不应又返回 Promise 又调用 done，造成重复推进。

插件通过注册形成封装范围，装饰与 hook 的可见性取决于注册关系，不是所有定义都全局存在。把一个 hook 注册在错误的子插件范围，其他路由不会自动继承。遇到插件能力缺失时，检查注册顺序、封装树与兼容版本，不要用任意类型断言掩盖实际对象没有某个方法。

## 完整实验与结果

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build` 后执行 `node lessons/lesson-05.mjs`。它真实监听随机环回端口，结束后 app.close，下面是完整脚本。

```js
import assert from 'node:assert/strict'
import { withFastify } from './support.mjs'
await withFastify(async base => {
  const send = title => fetch(`${base}/items`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title }),
  })
  assert.equal((await send(42)).status, 400)
  const response = await send('fastify')
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { id: 1, title: 'fastify' })
  console.log('Fastify validated input and serialized the public response')
})
```

数字 title 失败，文本成功，响应中没有 internal。测试还验证实际 hook 写入的追踪头、异步失败后健康请求可用。原生 Fastify 示例仍是固定教学返回值，不是持久 CRUD；严格 schema 和高效序列化不会自动建立事务或数据存储。

## Schema 的来源也有信任边界

验证和序列化可能编译schema形成执行逻辑，schema应来自受信任的应用代码与受控配置。不要让外部用户任意上传schema后直接进入编译器，并误认为“它只是JSON所以安全”。用户设计的表单协议如果需要动态解释，应先限定允许的关键字、深度与规模，使用独立受控解析，而不是把运行时框架内部配置全部暴露出去。

错误响应同样需要契约。输入失败应给出可理解的公开原因，内部异常则保留请求标识用于日志关联；不能将schema错误全都吞掉返回空成功对象。输出schema的状态码键也要与实际reply.code一致，否则你以为覆盖了某个响应，实际走的可能是另一条未声明分支。

练习为额外字段、空白字符串和过大正文各补一个输入，解释分别由 schema、处理器和字节上限哪层处理。再画一个父插件、两个子插件的 hook 范围图，不要求本轮做生产网关。验收给出运行配置、状态和输出字段，并说明为何不能将 Express 中间件直接当成所有 Fastify hook。参考：[验证与序列化](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/)。

[上一课](./04-Express异步与错误.md) · [下一课](./06-NestExpressAdapter.md) · [阶段目录](./index.md)
