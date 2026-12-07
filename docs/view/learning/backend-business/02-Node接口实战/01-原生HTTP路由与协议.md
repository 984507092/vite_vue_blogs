---
title: "原生 HTTP 路由：把订单协议变成可执行入口"
description: "以多租户订单真实接口掌握原生 HTTP 路由，含可运行实验、失败对照和验收。"
track: "backend-business"
stage: "02-Node接口实战"
order: 1
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
  - https://nodejs.org/docs/latest-v24.x/api/url.html
---

# 原生 HTTP 路由：把订单协议变成可执行入口

<MechanismDiagram id="saas-http-request-boundaries" title="订单请求的验证边界" />

**读图：** 沿左列向下读取一次受保护请求：先验证Bearer，再由SQLite成员关系确定tenant和角色，随后判断路由能力，读取有限JSON并验证结构，最后调用领域。右列展示拒绝和完成出口。认证或输入通过不意味着拥有对象，Service之后仍需检查归属、状态和版本；Nest的正文读取顺序是本项目关闭默认parser后的明确选择。

本课目标是建立第一条可观察的请求链：客户端发送方法、路径和头，服务器选择处理器，处理器调用领域服务，再把结果写入响应。前置是会运行 Node 24 和理解对象、函数、Promise。无需先安装 Express；原生 `node:http` 能让协议边界清晰可见。完整代码下载：[SaaS 订单实验包](/learning/saas-orders-lab.zip)。解压后在项目根执行 `npm ci --ignore-scripts`、`npm run setup`、`npm run build`，日常运行 `npm run start:node`，默认端口3520。

## 路由为什么必须同时匹配方法与路径

`GET /api/v1/orders` 是读取列表，`POST /api/v1/orders` 是创建订单。同一个路径并不能唯一表达操作。如果只判断字符串“包含 orders”，那么 `/orders-old`、详情和命令都可能误入创建逻辑。项目使用按方法和正则表达式匹配的路由表；路径正则以开始和结束锚点约束，详情只接受限定长度的标识符。查询字符串先交给 `URL` 解析，因此 `?page=2` 不会被误认为路径的一部分。

请求对象是可读流，响应对象是可写流。调用 `createServer` 只注册回调，`listen` 才让操作系统开始监听。一次连接还可能承载多次HTTP请求，所以连接、请求、订单是三个不同的生命周期。订单ID在数据库中持久存在，不应取TCP连接作为用户或订单身份。项目的 `requestId` 每次生成，只用于排查，不承担鉴权。

处理器把HTTP动作翻译成业务动作。创建处理器传入身份、输入和幂等键；发货处理器传入命令及期望版本，而不会接收任意 `status`。这样接口本身就表达允许的业务操作。以下是实际入口的路由约定，所有写入默认都需要认证。

| 方法与路径 | 输入 | 成功含义 |
| --- | --- | --- |
| GET /health | 无 | 当前HTTP入口可响应 |
| GET /api/v1/orders | page、pageSize | 当前身份可见订单 |
| POST /api/v1/orders | items、Idempotency-Key | 订单已持久化并预占库存 |
| GET /api/v1/orders/:id | 路径id | 单个可见订单 |
| POST /api/v1/orders/:id/cancel | expectedVersion | 取消及释放库存已提交 |
| POST /api/v1/orders/:id/ship | expectedVersion | 仓管发货状态已提交 |
| POST /api/v1/orders/:id/receive | expectedVersion | 本人确认收货已提交 |

## 先运行一条没有外部服务的完整链

下面代码块在实验包根目录保存为 `lesson.cjs` 后运行 `node lesson.cjs`。它创建临时内存数据库、真实监听随机端口、通过HTTP读取健康状态与订单列表，最后释放资源。内存数据库只用于这个实验，日常入口使用文件数据库。

```js
const { once } = require('node:events');
const { createDomain } = require('./shared/domain.cjs');
const { createServer } = require('./node/server.cjs');
const { issueToken } = require('./shared/auth.cjs');
async function main() {
  const secret = 'lesson-only-' + 'a'.repeat(48);
  const domain = createDomain(':memory:');
  const server = createServer({ domain, secret });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const health = await fetch(base + '/health');
    console.log(health.status, (await health.json()).data.status);
    const response = await fetch(base + '/api/v1/orders', {
      headers: {
        authorization: 'Bearer ' + issueToken('buyer-a', secret),
        'x-tenant-id': 'tenant-a'
      }
    });
    const result = await response.json();
    console.log(response.status, result.data.total, result.data.pageSize);
  } finally {
    server.closeIdleConnections();
    await new Promise(resolve => server.close(resolve));
    domain.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

预期两行是 `200 ok` 与 `200 0 20`。`listen(0)` 让系统分配空闲端口，所以无需与本机服务抢3520；测试据此知道请求确实打到了本次启动的进程。`await fetch` 得到响应头并不等于正文已读取，第二个 `await response.json()` 才消费响应体。`finally` 在断言失败或网络错误时同样关闭服务，避免实验退出后端口仍被占用。

## 响应完成与失败边界

成功使用 `{data: ...}`，错误使用 `{error:{code,message}}`。HTTP状态与业务错误码各司其职：状态便于网关和客户端通用分支，错误码帮助界面区分库存与版本冲突。项目首次创建201，同键重放200并返回原创建快照；订单后续已取消或付款时，重放快照仍为初始version=1，查询详情才得到当前状态。`writeHead` 后响应头已提交，再尝试改状态通常会触发重复响应错误，因此每条控制路径只调用一次 `send`，公共健康检查响应后立即返回。

日志只记录请求ID、方法、状态、耗时。没有输出Authorization、请求正文或完整用户隐私。`cache-control: no-store` 限制本地敏感接口被通用缓存保存，但它不能代替后端租户隔离。健康返回ok也只证明HTTP活着；未实现独立就绪检查、数据库迁移状态和外部支付可用性。

如果出现 `EADDRINUSE`，检查当前端口对应进程或通过 `NODE_PORT` 改端口；不要把旧服务的响应当本次代码生效。如果健康200而订单401，说明路由已经正常，问题在凭证链。如果响应500且正文没有堆栈，这是有意保护内部信息，应结合请求ID在服务侧排查。请求头超过等待时间、正文迟迟不发完属于连接资源问题，本项目配置了头和请求超时，正式部署还应在反向代理设置相同方向的限额。

## 实际路由表如何连接处理器

以下摘录直接来自node/server.cjs，依赖createServer闭包中的domain，不是脱离上下文独立运行的新服务器。完整path和method同时匹配，permission先于正文读取，creation决定首次201与重放200。

```js
// source: node/server.cjs
  const routes = [
    { method: 'GET', path: /^\/api\/v1\/orders$/, permission: 'orders:read', run: (p, match, url) => domain.list(p, Object.fromEntries(url.searchParams)) },
    { method: 'POST', path: /^\/api\/v1\/orders$/, permission: 'orders:create', body: true, creation: true, run: (p, match, url, body, req) => domain.createWithOutcome(p, body, req.headers['idempotency-key']) },
    { method: 'GET', path: /^\/api\/v1\/orders\/([a-zA-Z0-9_-]{1,128})$/, permission: 'orders:read', run: (p, match) => domain.get(p, match[1]) },
    ...['cancel', 'ship', 'receive'].map(action => ({ method: 'POST', path: new RegExp('^/api/v1/orders/([a-zA-Z0-9_-]{1,128})/' + action + '$'), permission: 'orders:' + action, body: true, run: (p, match, url, body) => domain.command(p, match[1], action, commandInput(body)) }))
  ];
```

## 练习与验收

先调用健康接口，再删除列表请求的Authorization，确认得到401而不是空列表；将相同地址从GET改成未知方法，确认认证成功后返回404。随后启动文件数据库入口，用README步骤创建订单，重启服务后查询仍存在。验收时说明进程监听成功、路由被匹配、订单事务已提交各有什么证据。源码对应包内node/server.cjs与shared/domain.cjs；协议基础可回看[服务与路由最小链路](../../node/09-数据与IO基础/20-服务与路由最小链路.md)。

---

[本阶段索引](./index.md) · [课程总览](../index.md) · [下一课](./02-输入校验与幂等键.md)

