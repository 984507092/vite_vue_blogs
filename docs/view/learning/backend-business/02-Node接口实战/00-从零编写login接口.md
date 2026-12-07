---
title: "Node原生HTTP：从零编写login接口与路由表"
description: "用node:http创建服务，再显式注册路由表、Controller和Service，完成真实密码登录与Bearer读取订单。"
track: backend-business
stage: 02-Node接口实战
order: 0
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
  - https://nodejs.org/docs/latest-v24.x/api/url.html
---

# Node原生HTTP：从零编写login接口与路由表

<MechanismDiagram id="native-http-route-table" title="原生HTTP：注册路由表，再由createServer分发" />

**读图：** 左上是启动期：router.post将方法、完整路径和Controller函数存入Map，尚未执行业务。右上是请求期：http.createServer收到请求，dispatch解析pathname并按method查Map，再await选中的Controller。Controller读JSON并调用共享登录Service，最后返回响应。没有匹配交给404边界；参数、通配符与子Router不在这个教学注册器范围内。

这是三种Node写法的第一种。Node是运行时，`node:http`提供HTTP服务和请求/响应流，没有内置Express那样的Router。用方法和路径手动分发在技术上可行；项目教学还要展示服务如何启动、路由如何登记、请求如何交给Controller，而不是只给一个脱离上下文的if。

本课用一个小型**精确路径路由表**组织代码：`router.post(path, handler)`负责登记，`http.createServer()`接到请求后调用`router.dispatch()`；Controller接参数，Service验密码。这个router是本课自己的模块，不是Node内置API。完成后对照[Express Router](./00a-ExpressRouter登录接口.md)和[Koa Router](./00b-KoaRouter登录接口.md)，观察框架替我们做了什么。

## 第一步：准备完整项目与文件

[下载完整源码包](/learning/saas-orders-lab.zip)，解压后在含package.json的目录操作。以下完整文件依赖包内已提供的shared模块；不能只复制登录入口到空目录就拥有数据库和密码实现。

```text
saas-orders-lab/
  node/http-router.cjs       # 本课精确路由表
  node/login-first.cjs       # 本课完整HTTP入口与两个Controller
  node/server.cjs            # 原订单完整API入口，含写命令
  shared/body.cjs            # 有界JSON正文解析
  shared/login.cjs           # 校验字段、验证密码、签Token
  shared/domain.cjs          # SQLite账号、成员和订单数据
  shared/auth.cjs            # Bearer验证
  scripts/login-client.mjs   # Node24请求客户端
  .env                      # 本机生成，不提交
```

```powershell
node --version
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
```

使用Node24。首次`setup`生成随机TOKEN_SECRET和LEARNING_LOGIN_PASSWORD，不打印秘密、不覆盖已有.env；旧项目执行`npm run setup-login`只补缺少的登录配置。账号已有散列时不会用新的.env值重置密码，所以请保留初始化文件；修改配置不等于修改数据库账号。没有登录配置返回503，不启用通用默认密码。

## 第二步：先写清楚路由注册器

创建`node/http-router.cjs`并保存下面**完整文件**。它只支持精确GET/POST路径，故意不实现参数、通配符、子Router、插件或中间件系统。学习它是为了理解分发；需要这些能力时直接使用后两课的框架Router。

```js
// source: node/http-router.cjs
// A deliberately small exact-path router for the node:http lesson.
// No parameters, wildcards, prefixes or implicit trailing-slash handling.
function createRouter() {
  const routes = new Map();
  function register(method, path, handler) {
    if (typeof path !== 'string' || !path.startsWith('/') || /[?#]/.test(path)) throw new TypeError('Use a pathname without a query or fragment');
    if (typeof handler !== 'function') throw new TypeError('Route handler must be a function');
    const key = method + ' ' + path;
    if (routes.has(key)) throw new Error('Route already registered: ' + key);
    routes.set(key, handler);
  }
  return {
    get(path, handler) { register('GET', path, handler); },
    post(path, handler) { register('POST', path, handler); },
    async dispatch(req, res) {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      const handler = routes.get(req.method + ' ' + pathname);
      if (!handler) return false;
      await handler(req, res);
      return true;
    },
  };
}
module.exports = { createRouter };
```

`routes`是一个Map，键例如`POST /api/v1/auth/login`，值是实际处理函数。注册阶段只保存函数，不执行登录。请求到来时，URL解析器分离查询字符串，dispatch按方法和pathname取函数、await它执行。没有找到返回false，交给应用统一404。重复登记立即报错，避免后一次悄悄覆盖前一次。

这里的`new URL(req.url, 'http://localhost')`仅用于解析当前请求目标，不会向localhost发送请求。请求头Host也不会决定要调用哪个数据库或租户。`?from=lesson`不属于pathname；`/login/extra`和`/login/`则是不同精确路径。本路由表不会自动规范化尾斜杠，边界写入测试。

## 第三步：用node:http接入路由与Controller

保存`node/login-first.cjs`的完整内容：

```js
// source: node/login-first.cjs
const http = require('node:http');
const { createDomain } = require('../shared/domain.cjs');
const { createLoginService } = require('../shared/login.cjs');
const { readJson } = require('../shared/body.cjs');
const { publicError } = require('../shared/errors.cjs');
const { createRouter } = require('./http-router.cjs');
const { verifyBearer } = require('../shared/auth.cjs');
function createLoginServer(options) {
  const service = createLoginService(options);
  const router = createRouter();
  function send(response, status, body) {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify(body));
  }
  const authController = {
    async login(request, response) {
      const body = await readJson(request);
      const data = await service.login(body, request.socket.remoteAddress);
      send(response, 200, { data });
    },
  };
  const ordersController = {
    list(request, response) {
      const subject = verifyBearer(request.headers.authorization, options.secret);
      const principal = options.domain.resolvePrincipal(subject, request.headers['x-tenant-id']);
      const query = Object.fromEntries(new URL(request.url, 'http://localhost').searchParams);
      send(response, 200, { data: options.domain.list(principal, query) });
    },
  };
  router.post('/api/v1/auth/login', authController.login);
  router.get('/api/v1/orders', ordersController.list);
  const server = http.createServer(async (request, response) => {
    try {
      if (!await router.dispatch(request, response)) {
        request.resume();
        send(response, 404, { error: { code: 'NOT_FOUND', message: 'Route not found' } });
      }
    } catch (error) {
      if (!response.headersSent && !response.destroyed) { const result = publicError(error); send(response, result.status, result.body); }
    }
  });
  server.requestTimeout = 15000; server.headersTimeout = 10000;
  return server;
}
if (require.main === module) {
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  const server = createLoginServer({ domain, secret: process.env.TOKEN_SECRET, learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD });
  server.listen(Number(process.env.NODE_PORT || 3520), '127.0.0.1', () => console.log('Minimal login listening on http://127.0.0.1:' + server.address().port));
  let stopping = false;
  function stop() { if (stopping) return; stopping = true; server.close(() => domain.close()); }
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
module.exports = { createLoginServer };
```

先看这两条注册：

```js
// source: node/login-first.cjs
  router.post('/api/v1/auth/login', authController.login);
  router.get('/api/v1/orders', ordersController.list);
```

没有括号的`authController.login`是在传函数；如果写成`login()`，就会在启动时调用它，拿不到本次请求。每次请求先到`http.createServer`回调，再由router选Controller。路由表只管分发，自己不保存密码或检查订单归属。

登录Controller顺序是：`await readJson(request)`从有限字节流得到对象 → `service.login(body, socket地址)`验证账号密码 → `send(response, 200, {data})`返回JSON。Controller无需重复写scrypt。订单Controller是另一条受保护路由，先验Bearer，再查tenant membership，最后调用domain.list；登录公开并不表示订单公开。

最外层try/catch负责将异步失败转为稳定HTTP错误；没有注册的请求返回404并排空正文。handler抛错不会被router吞掉；响应只完成一次。`listen()`才开始监听端口，单独定义createLoginServer或路由表不会对外提供服务。

## 第四步：启动并真正请求login

在包根执行：

```powershell
node --env-file=.env node/login-first.cjs
```

默认监听回环3520，地址打印`Minimal login listening...`。它现在同时注册login和只读orders，便于完整对照。要创建、取消、发货或收货，先停这个进程，再`npm run start:node`启动原完整订单入口；两者不能同时占3520。别把文档站4186当后端地址。

服务保持运行，在**第二个PowerShell终端**进入相同包目录：

```powershell
$base = 'http://127.0.0.1:3520'
$learningPassword = (Get-Content .env | Where-Object { $_ -match '^LEARNING_LOGIN_PASSWORD=' }) -replace '^LEARNING_LOGIN_PASSWORD=', ''
$body = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json
$login = Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $body
$login.data | Select-Object tokenType, expiresIn, user

$headers = @{
  Authorization = "Bearer $($login.data.accessToken)"
  'X-Tenant-Id' = 'tenant-a'
}
$orders = Invoke-RestMethod "$base/api/v1/orders" -Headers $headers
$orders.data
```

第一条HTTP200的data包含accessToken、tokenType为Bearer、expiresIn600和user{id,username}。示例命令只输出安全摘要，不打印可用Token。第二条HTTP200读取本人订单，有界列表total可能为0，这不表示登录失败。

地址栏直接打开login发的是GET，而本表只注册POST，因此404。请求JSON字段来自`-Body`，不来自查询参数；密码不能放URL或日志。JSON大小上限16KiB，解析成功后共享Service仍检查username/password类型、长度和额外字段。

也可在包根运行现有Node24客户端：

```powershell
$env:DEMO_URL = 'http://127.0.0.1:3520'
node scripts/login-client.mjs
```

它用fetch发送相同login再读orders，预期摘要为`Login: 200 Bearer 600 buyer-a`与`Orders: 200 total 0`。请由Node运行，不在文档网页控制台跨端口粘贴；真正前端需同源或开发代理。

## 第五步：知道真正验证发生在哪里

`shared/login.cjs`先校验输入，再查询SQLite credentials中的username、subject、salt和password_hash。它按记录的salt计算scrypt并比较；未知账号也计算dummy散列，未知账号和错密码统一401。**只有匹配后才调用issueToken**，不是收到username就直接生成Token。

密码散列用固定本机教学参数N16384/r8/p1，64字节输出，各账号随机16字节salt；它是锁定的可运行实验基线，生产需独立评估参数与迁移。初始化同步计算发生在启动，登录走异步KDF，并在提交前限制并发；数据库只存散列，本机.env仍含初始化秘密，需要本机权限保护。

失败预算按socket地址：一分钟五次失败，最多64桶、进程最多两个验证在途，拒绝时429，无无限队列。它不相信任意X-Forwarded-For，也不构成多实例防护。Token仅证明本机教学身份；tenant头只是选择器，domain每次查询当前成员与权限，仍能403或404。

## 第六步：验证边界并对照框架

| 请求或失败 | 本课结果 | 理由 |
| --- | --- | --- |
| 正确POST login | 200和600秒Token | Service验密码成功 |
| GET login / 相似子路径 | 404 | 本精确表未登记该组合 |
| 正文不是JSON媒体类型 | 415 | 正文读取器拒绝 |
| JSON坏、空密码、多传role | 422 | 格式或字段不满足 |
| 错密码 / 不存在账号 | 相同401 | 不暴露账号存在细节 |
| 正文超过16KiB | 413 | 有界读取 |
| 失败或KDF预算耗尽 | 429 | 本机预算，不无限重试 |
| 不带Bearer访问orders | 401 | 订单仍是受保护路由 |
| 有Token但无当前租户成员 | 403 | 身份不等于租户资格 |

运行`npm test`可验证真实HTTP。原生router测试还检查query不影响pathname、尾斜杠不自动匹配、重复登记拒绝、async错误传给HTTP边界。请求测试不能只断言200，还要确认实际handler、权限、响应与数据效果。

这个精确表展示了“注册→查找→执行”的原理。Express提供Router、参数匹配、链式中间件和错误分发；Koa以中间件组合为核心，需要独立安装Router与正文解析器。三种都是基于Node HTTP生态的有效方式，下一步按[Express课](./00a-ExpressRouter登录接口.md)、[Koa课](./00b-KoaRouter登录接口.md)运行相同业务，比较路由接线而非重写密码算法。

[阶段目录](./index.md) · [Express Router](./00a-ExpressRouter登录接口.md) · [Koa Router](./00b-KoaRouter登录接口.md) · [NestJS对照](../03-NestJS接口实战/00-从零编写login接口.md)

