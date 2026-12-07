---
title: "Koa Router：用Router与洋葱中间件编写login接口"
description: "安装Koa社区Router和正文解析包，按完整文件注册login与受保护订单列表，理解ctx、await next、allowedMethods和3524请求。"
track: backend-business
stage: 02-Node接口实战
order: 0.2
date: 2026-12-07
sources:
  - https://koajs.com/
  - https://github.com/koajs/router
  - https://github.com/koajs/bodyparser
---

# Koa Router：用Router与洋葱中间件编写login接口

<MechanismDiagram id="koa-router-onion" title="Koa Router：洋葱中间件与方法处理" />

**读图：** 先进入外层错误边界，再到Router routes。本例匹配POST路由后，执行路由内媒体检查、有限JSON解析和Controller；Controller读取ctx.request.body、调用Service并设置ctx.body。await next使后续中间件在内部运行，完成后回到外层。未处理的方法进入allowedMethods并在回程确定OPTIONS、405和Allow，不能用它代替routes。正常命中的login不需要再走方法拒绝分支。

## 要完成的是一个能请求的接口

本课继续写 `POST /api/v1/auth/login`：用户名密码从JSON进入，Service验证后返回600秒Bearer，再访问 `GET /api/v1/orders`。你将看到Koa的ctx怎样代替Express的request/response，以及Router与bodyParser为什么要单独安装。前置是async/await与[Express Router课](./00a-ExpressRouter登录接口.md)；也可直接从[通用路由入门](../01-业务与接口设计/00-第一个接口与路由入门.md)过来。

这份Koa入口只实现真实login与受保护的订单列表对照，默认3524。创建、取消、支付、发货和收货HTTP命令没有在这里注册。共享Service与数据库可以让列表看到其他入口创建的数据，但不会自动给Koa产生那些路由。课程不把“列出未来功能”当作已写出接口。

## 第一步：安装的是三个层次

下载[完整实验项目](/learning/saas-orders-lab.zip)，进入含package.json的saas-orders-lab根目录。首次安装与初始化：

```powershell
node --version
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
```

固定基线是Node24.x、Koa3.3.0、@koa/router15.7.1、@koa/bodyparser6.1.0。Koa本体提供应用、Context和中间件组合，**不自带Router或JSON正文解析器**。Router负责匹配方法路径，bodyParser负责读有限正文；二者都是明确安装并导入的社区包，不是写new Koa就自动可用。如果另建空项目，相关安装命令为 `npm install --save-exact koa@3.3.0 @koa/router@15.7.1 @koa/bodyparser@6.1.0`，仍需自己提供本项目的shared实现。本课按完整包的锁文件安装，不再另外升级它。

setup只在新环境生成随机本机秘密，已有.env使用 `npm run setup-login`补缺失登录配置，不覆盖原密钥或密码。三账号的实际密码来自本机.env，数据库存独立salt的scrypt结果；重启不会重置。查看密码应在自己的终端读取，不在HTTP响应或服务日志打印。缺登录配置返回503，不使用任何通用示例口令。

## 第二步：文件怎样连接起来

```text
saas-orders-lab/
  package.json / package-lock.json
  .env
  koa/
    server.cjs                 创建数据库、组装Koa、监听3524
    app.cjs                    最外错误边界、Router注册、404/405响应
    router.cjs                 prefix、post/get、bodyParser、订单认证
    controller.cjs             读取ctx.request.body，设置ctx.body
  shared/login.cjs             真实查账号、验密码、预算和签token
  shared/domain.cjs            SQLite与成员/订单查询
  shared/auth.cjs              Bearer与动作权限
  shared/errors.cjs            已知错误映射
  scripts/login-client.mjs     终端fetch客户端
```

可执行 `New-Item -ItemType Directory -Force koa`，再按下面四个文件分别保存。下载包已有这些文件时直接对照。每个 `// source:`标记都是相对于项目根的真实完整文件，依赖shared目录随完整包提供；代码不是一个贴进任意空目录就能工作的孤立片段。

### controller.cjs：请求body和响应body不是一回事

```js
// source: koa/controller.cjs
function createController({ domain, loginService }) {
  return {
    async login(context) {
      const data = await loginService.login(context.request.body, context.req.socket.remoteAddress);
      context.status = 200;
      context.body = { data };
    },
    list(context) {
      context.status = 200;
      context.body = { data: domain.list(context.state.principal, context.query) };
    }
  };
}
module.exports = { createController };
```

Koa为每次请求建立context，常简称ctx。`context.request.body`来自bodyParser，是客户端提交的username/password对象；`context.body`是服务器将要发送的响应。把后者读成输入或把前者赋成输出，都会写错方向。`context.req`是底层Node IncomingMessage，当前只从它的socket取得连接地址，不从客户端提交的ip字段决定失败预算。

async login等待共享Service完成，成功后设置status200和body；Koa在中间件完成后把响应序列化写出，无需自己调用res.end。若混用底层res.end和ctx.body，框架可能已失去响应控制。list从 `context.state.principal`取本请求已建立的主体，从 `context.query`取分页参数，后端仍校验允许字段和数据范围。不要把principal放在应用级全局变量，否则并发请求会互相覆盖用户。

### router.cjs：前缀、正文和局部认证链

```js
// source: koa/router.cjs
const Router = require('@koa/router');
const { bodyParser } = require('@koa/bodyparser');
const { fail } = require('../shared/errors.cjs');
const { verifyBearer, assertPermission } = require('../shared/auth.cjs');
async function requireJson(context, next) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(context.get('content-type'))) fail(415, 'MEDIA_TYPE', 'Use application/json');
  const encoding = context.get('content-encoding');
  if (encoding && encoding !== 'identity') fail(415, 'MEDIA_TYPE', 'Compressed login bodies are not supported');
  await next();
}
function createAuthRouter(controller) {
  const router = new Router({ prefix: '/api/v1/auth', strict: true, sensitive: true });
  const json = bodyParser({
    enableTypes: ['json'], jsonLimit: '16kb', jsonStrict: true,
    onError(error, context) {
      if (error.status === 413) fail(413, 'BODY_LIMIT', 'JSON body exceeds 16 KiB');
      if (error.status === 415) fail(415, 'MEDIA_TYPE', 'Use UTF-8 application/json');
      fail(422, 'VALIDATION', 'Malformed JSON');
    }
  });
  router.post('/login', requireJson, json, controller.login);
  return router;
}
function createOrdersRouter({ domain, secret, controller }) {
  const router = new Router({ prefix: '/api/v1/orders', strict: true, sensitive: true });
  router.get('', async (context, next) => {
    context.state.principal = domain.resolvePrincipal(verifyBearer(context.get('authorization'), secret), context.get('x-tenant-id'));
    assertPermission(context.state.principal, 'orders:read');
    await next();
  }, controller.list);
  return router;
}
module.exports = { createAuthRouter, createOrdersRouter };
```

这里的最终登录路径是 **Router prefix `/api/v1/auth` + post路径 `/login` = `/api/v1/auth/login`**，方法由post决定。创建Router对象还不等于注册到Koa，下一文件要调用routes。与Express挂载前缀的写法对照，本例把前缀放进Router构造器，不能在应用层再手拼同一个前缀。文件名controller.cjs或函数名login不影响URL。

登录链先requireJson，拒绝非application/json与本例不支持的压缩正文；再由bodyParser读取JSON，最后才到Controller。`enableTypes`只开启json，jsonLimit16kb限制保留输入，jsonStrict约束JSON顶层形状；这些都不能代替Service校验username/password字段。parser的错误配置名是 **onError**，大小写必须与当前包API一致；写成onerror会变成你以为生效而实际上没执行的配置。

Koa的 `await next()`把控制交给后续中间件，并在后续完成后返回。requireJson如果通过就await next；拒绝时直接抛受控错误，不继续调用Controller。订单GET链先验证Bearer，按租户选择器重新查membership，再检查orders:read，最后把principal放入ctx.state后await next进入list。只有登录POST没有前置Bearer；不能照抄成“所有auth路径公开”，新增其他敏感路由要明确加自己的保护链。

### app.cjs：洋葱的外层为什么必须先注册

```js
// source: koa/app.cjs
const Koa = require('koa');
const { randomUUID } = require('node:crypto');
const { createLoginService } = require('../shared/login.cjs');
const { AppError, publicError } = require('../shared/errors.cjs');
const { createController } = require('./controller.cjs');
const { createAuthRouter, createOrdersRouter } = require('./router.cjs');
function createApp({ domain, secret, learningLoginPassword, logger = () => {} }) {
  const app = new Koa();
  const loginService = createLoginService({ domain, secret, learningLoginPassword });
  const controller = createController({ domain, loginService });
  // Outermost boundary runs again after allowedMethods has determined 405/Allow.
  app.use(async (context, next) => {
    const requestId = randomUUID(), started = Date.now();
    context.set({ 'cache-control': 'no-store', 'x-request-id': requestId });
    try {
      await next();
      if (context.status === 404) throw new AppError(404, 'NOT_FOUND', 'Route not found');
      if (context.status === 405 || context.status === 501) context.body = { error: { code: 'METHOD_NOT_ALLOWED', message: 'Method is not registered for this route' } };
    } catch (error) {
      const result = publicError(error);
      context.status = result.status; context.body = result.body;
    } finally { logger({ requestId, method: context.method, status: context.status, durationMs: Date.now() - started }); }
  });
  const authRouter = createAuthRouter(controller);
  const ordersRouter = createOrdersRouter({ domain, secret, controller });
  app.use(authRouter.routes());
  app.use(authRouter.allowedMethods());
  app.use(ordersRouter.routes());
  app.use(ordersRouter.allowedMethods());
  // Do not put a throwing terminal 404 before allowedMethods can return.
  return app;
}
module.exports = { createApp };
```

按注册顺序看：最外错误与请求记录中间件进入，await next后进入auth routes、allowedMethods与orders routes。命中Handler后，控制再沿await逐层返回，最外层可以看到最终status、统一错误正文和耗时。图中的两次经过是进入与回程，不是把同一个HTTP请求发送了两遍。

`routes()`负责找到匹配方法和路径并执行；`allowedMethods()`在适当时处理OPTIONS与已知路径的错误方法，设置Allow、405或不支持方法时的501。它不生成登录业务，也不代替Bearer。调用顺序要保证它们能先从下游返回；若在末尾直接throw404，而上游的allowedMethods尚未检查最终状态，就可能把本应405的请求抢成404。因此这里在**最外层await next返回后**检查404，并保留405/501的状态和Allow，再只调整响应正文。未知路径仍404，不把每条不存在路径都改为405。

洋葱错误边界需要await：下游返回Promise的拒绝才能回到外层try/catch。只写next()不等待，外层可能提前完成，错误归属和状态都不再受这段catch保证；next也不能调用两次。独立timer、事件回调或没有接回链的后台Promise，需要自己的错误处理和生命周期，不能从“用了Koa async”推导它们会被全部捕获。

错误出口只把已知AppError的状态与安全正文发给客户端，未知错误通用500。日志只保留requestId、method、status、durationMs；不记录password、Authorization或token。请求ID和no-store属于全局处理，业务认证则在已注册的订单路由上显式执行；向app新增入口时仍要审查认证，不要把目录结构当安全边界。

### server.cjs：监听的仍然是HTTP Server

```js
// source: koa/server.cjs
const { createDomain } = require('../shared/domain.cjs');
const { createApp } = require('./app.cjs');
function main() {
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  let server;
  try {
    const app = createApp({ domain, secret: process.env.TOKEN_SECRET, learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD, logger: record => console.log(JSON.stringify(record)) });
    server = app.listen(Number(process.env.KOA_PORT || 3524), '127.0.0.1', () => console.log('Koa login/list API listening on http://127.0.0.1:' + server.address().port));
    server.requestTimeout = 15000; server.headersTimeout = 10000; server.keepAliveTimeout = 5000;
    server.once('error', error => { console.error(error.code || 'SERVER_ERROR'); domain.close(); process.exitCode = 1; });
  } catch (error) { domain.close(); throw error; }
  let stopping = false;
  function stop() {
    if (stopping) return; stopping = true;
    server.close(() => domain.close());
    const deadline = setTimeout(() => server.closeAllConnections(), 5000); deadline.unref();
  }
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
if (require.main === module) { try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; } }
module.exports = { main };
```

new Koa只组装中间件，app.listen才启动3524。Koa内部回调最终交给Node HTTP Server，返回对象能设置headersTimeout、requestTimeout和keepAliveTimeout。15秒接收预算不是Service总执行时限；停止时close停止接新连接、等待现有请求，再以5秒定时动作关闭残留连接，不能由此宣称数据库或外部任务都已自动取消。端口报占用时先检查进程，不启动第二个同端口服务，也不停止他人的程序。

## 第三步：启动3524，在另一窗口POST登录

服务终端在项目根执行：

```powershell
npm run start:koa
```

另开PowerShell7终端，也进入同一目录。完整请求如下，base和密码在这个窗口重新赋值：

```powershell
$base = 'http://127.0.0.1:3524'
$learningPassword = (Get-Content .env | Where-Object { $_ -match '^LEARNING_LOGIN_PASSWORD=' }) -replace '^LEARNING_LOGIN_PASSWORD=', ''
$body = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json -Compress
$login = Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $body
$login.data | Select-Object tokenType, expiresIn, user
$headers = @{ Authorization = "Bearer $($login.data.accessToken)"; 'X-Tenant-Id' = 'tenant-a' }
$orders = Invoke-RestMethod "$base/api/v1/orders?page=1&pageSize=20" -Headers $headers
$orders.data
```

登录无需Authorization与租户头，成功200返回accessToken、Bearer、600及用户id/username。返回token不是任何租户的通行证；第二次请求才带X-Tenant-Id选择tenant-a，由后端成员和角色规则决定可见订单。列表为items/total/page/pageSize，新数据库为空也正常。这个入口没有创建命令，不能从登录成功推断付款、发货等写路由已实现。

文档站4186不等于API3524。地址栏发GET，访问login会涉及错误方法处理，不是在验证用户名密码；真正登录需POST加JSON。读取本机.env只是终端赋值，不要在截图或日志里把整个login对象和密码打印出来。

## 第四步：Node24 fetch也可以发相同请求

下面是包内完整脚本，和其他入口共享，不需要在浏览器控制台执行：

```js
// source: scripts/login-client.mjs
// Run with Node 24 from the project root; never paste into a documentation page console.
process.loadEnvFile('.env');
const base = process.env.DEMO_URL || 'http://127.0.0.1:3520';
const response = await fetch(base + '/api/v1/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'buyer-a', password: process.env.LEARNING_LOGIN_PASSWORD })
});
const result = await response.json();
if (!response.ok) throw new Error('Login HTTP ' + response.status + ': ' + result.error?.code);
console.log('Login:', response.status, result.data.tokenType, result.data.expiresIn, result.data.user.username);
const orders = await fetch(base + '/api/v1/orders', {
  headers: { authorization: result.data.tokenType + ' ' + result.data.accessToken, 'x-tenant-id': 'tenant-a' }
});
const list = await orders.json();
if (!orders.ok) throw new Error('Orders HTTP ' + orders.status + ': ' + list.error?.code);
console.log('Orders:', orders.status, 'total', list.data.total);
```

第二个终端指定Koa地址：

```powershell
$env:DEMO_URL = 'http://127.0.0.1:3524'
node scripts/login-client.mjs
$env:DEMO_URL = $null
```

设置DEMO_URL是必要步骤，否则脚本默认请求3520，可能误把另一个入口成功算成Koa验证。预期 `Login: 200 Bearer 600 buyer-a`、`Orders: 200 total 0`，数据存在时总数不同。这是Node24客户端读取本机配置，不是在4186网页跨源fetch；若以后做网页，请配置同源代理并用相对路径，或专门配置可信来源，不能为了跑通把CORS对所有来源打开。

## 第五步：看清401、405和中间件失败

PowerShell7可以保留错误响应继续观察：

```powershell
$wrong = @{ username = 'buyer-a'; password = 'wrong' } | ConvertTo-Json -Compress
$failure = Invoke-WebRequest "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $wrong -SkipHttpErrorCheck
$failure.StatusCode
$failure.Content
$methodError = Invoke-WebRequest "$base/api/v1/auth/login" -Method Get -SkipHttpErrorCheck
$methodError.StatusCode
$methodError.Headers.Allow
```

错误密码或规范但不存在账号统一401；GET同一已注册登录路径应405并提示允许方法，不能拿405当密码错误。陌生路径404；缺字段、额外role或类型错误422；非JSON415；超16KiB413；失败窗口/并发预算429；缺本机登录配置503。认证正确但tenant不属于你是403，没有Bearer读取订单401。错误码出现在哪一关决定排查方向，不必一上来重装依赖或重设密码。

练习时把authRouter.routes这行暂时漏掉，观察无法命中；恢复后故意把next改成未await，画出外层先返回的问题，再还原。另用两种用户token验证订单范围，证明框架洋葱与业务授权是不同职责。最终验收应能从client请求一路指出Router、parser、Controller、Service与响应所在文件，给出登录200→GET orders200及负例记录；不把测试样本扩张为生产SSO、分布式风控或完整Koa订单写入。

[上一课：Express Router登录](./00a-ExpressRouter登录接口.md) · [原生Node登录](./00-从零编写login接口.md) · [阶段目录](./index.md)
