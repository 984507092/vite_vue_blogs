---
title: "Express Router：用express.Router编写login接口"
description: "按文件创建Express应用、Router、Controller与监听入口，明确请求正文、共享Service和错误中间件，再从3523登录读取订单。"
track: backend-business
stage: 02-Node接口实战
order: 0.1
date: 2026-12-07
sources:
  - https://expressjs.com/en/guide/routing.html
  - https://expressjs.com/en/guide/using-middleware.html
  - https://expressjs.com/en/guide/error-handling.html
  - https://expressjs.com/en/api.html#express.json
---

# Express Router：用express.Router编写login接口

<MechanismDiagram id="express-router-mount" title="Express Router：挂载前缀、路由、Controller与Service" />

**读图：** 客户端POST完整地址，app.use以/api/v1/auth挂载authRouter，Router内部只写/login。本例匹配POST路由后才执行该路由上的媒体检查和有限JSON解析，再调用Controller。Controller从req.body取数据并await共享Service，成功用res.json返回；异步错误进入最后的四参数错误处理中间件。注册前缀和子路径各写一次，不重复添加api前缀。

## 从“想写一个接口”开始

上一课用node:http和显式路由表，本课改用Express的Router完成同一个真实登录。完成后，你能指出在哪个文件写路径、哪行挂载到应用、username/password如何进入函数，以及错误最终由谁转成JSON。只要会Node24、require和async/await即可；不熟悉HTTP动词先读[第一个接口与路由入门](../01-业务与接口设计/00-第一个接口与路由入门.md)。

这份Express入口提供 **POST `/api/v1/auth/login` 和受保护的 GET `/api/v1/orders`**，用于比较框架接请求的方式。它调用项目已有的密码验证与SQLite订单Service，不重写一套密码学。它没有挂接创建、取消、付款、发货或收货HTTP路由；要做完整订单写操作，继续使用[原生Node入口](./00-从零编写login接口.md)或Nest入口。共享数据库和领域实现，不等于每种HTTP入口都自动暴露全部命令。

## 第一步：安装、初始化，确定工作目录

下载[完整实验项目](/learning/saas-orders-lab.zip)，解压后进入含package.json的 `saas-orders-lab` 根目录，不进入python目录，也不在文档站目录执行。包中固定Node24.x、Express5.3.0，package-lock.json固定传递依赖。首次执行：

```powershell
node --version
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
```

`npm ci`按锁文件安装Express与本项目其他依赖，不需要把Express全局安装；`setup`生成本机.env中的随机TOKEN_SECRET与LEARNING_LOGIN_PASSWORD，不在日志打印。如果已有旧.env，setup会拒绝覆盖，此时执行 `npm run setup-login` 只追加缺失的登录密码配置。已有字段为空要在本机处理，不能依赖一个公开通用密码。启动时每账号独立加盐保存散列，已有账号不会因重启或改.env重置密码。细节见[原生登录课](./00-从零编写login接口.md)。

若是自己另建纯Express练习，安装命令是 `npm install --save-exact express@5.3.0`；但这不会自动生成本项目的shared目录、数据库或登录Service。本课直接使用完整源码包，所有相对依赖都有定义。不要把单个Router复制到空目录后认为数据库实现也会出现。

## 第二步：按照职责创建四个文件

```text
saas-orders-lab/
  package.json / package-lock.json
  .env                         本机配置，不在源码包里
  express/
    server.cjs                 读配置、创建数据库、监听3523与关停
    app.cjs                    组装应用、挂载Router、404和错误出口
    router.cjs                 方法/路径、正文解析、订单认证
    controller.cjs             从request取参数，调用Service，返回响应
  shared/
    login.cjs                  校验登录字段、查账号、验密码、签token
    domain.cjs                 SQLite凭据仓库、成员关系和订单查询
    auth.cjs                   Bearer校验、动作权限
    errors.cjs                 受控错误及对外错误形状
  scripts/login-client.mjs     Node24 fetch登录与读取订单
```

下载包已有文件，打开逐行对照即可。手工编写时先 `New-Item -ItemType Directory -Force express`，再用编辑器按下文的文件名保存完整代码。四个代码块各对应一个完整文件，`// source:`相对于实验项目根目录；shared文件由完整包提供。require中的相对路径按当前模块文件的位置计算，所以controller里无需按终端所在目录猜路径。

### controller.cjs：从哪里取得参数

```js
// source: express/controller.cjs
function createController({ domain, loginService }) {
  return {
    async login(request, response) {
      const data = await loginService.login(request.body, request.socket.remoteAddress);
      response.status(200).json({ data });
    },
    list(request, response) {
      const data = domain.list(request.principal, request.query);
      response.status(200).json({ data });
    }
  };
}
module.exports = { createController };
```

这里login的request与response由Express传入。`request.body`是后面的JSON解析中间件放入的对象，Controller本身不再读data流，也不从GET查询串获取密码。`request.socket.remoteAddress`由已建立连接提供，给本机失败预算使用；它不是信任任意客户端提交的X-Forwarded-For。

`await loginService.login(...)`完成字段校验、数据库查账号、scrypt比较，成功后才返回含accessToken的结果。`response.status(200).json({data})`设置状态并写出JSON响应。Controller不是密码正确性的来源；如果把Service替换成“直接回传username”，路由虽能返回200，认证已经被删掉。

list函数中，`request.principal`由受保护路由的认证中间件建立，`request.query`来自URL查询参数，例如 `?page=1&pageSize=20`。查询参数最初仍是不可信输入，领域层限制允许字段和整数范围；不能把request.body、query和principal混成一个任意对象。

### router.cjs：把方法与路径绑定到Controller

```js
// source: express/router.cjs
const express = require('express');
const { TextDecoder } = require('node:util');
const { fail } = require('../shared/errors.cjs');
const { verifyBearer, assertPermission } = require('../shared/auth.cjs');
function requireJson(request, response, next) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers['content-type'] || '')) fail(415, 'MEDIA_TYPE', 'Use application/json');
  if (request.headers['content-encoding'] && request.headers['content-encoding'] !== 'identity') fail(415, 'MEDIA_TYPE', 'Compressed login bodies are not supported');
  next();
}
function createAuthRouter(controller) {
  const router = express.Router({ strict: true, caseSensitive: true });
  const json = express.json({
    limit: '16kb', strict: true, inflate: false,
    verify(request, response, bytes) {
      try { new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
      catch { fail(422, 'VALIDATION', 'Body must contain valid UTF-8'); }
    }
  });
  // Mounted by app.use('/api/v1/auth', router): only this POST is public.
  router.post('/login', requireJson, json, controller.login);
  return router;
}
function createOrdersRouter({ domain, secret, controller }) {
  const router = express.Router({ strict: true, caseSensitive: true });
  router.get('/', (request, response, next) => {
    request.principal = domain.resolvePrincipal(verifyBearer(request.headers.authorization, secret), request.headers['x-tenant-id']);
    assertPermission(request.principal, 'orders:read');
    next();
  }, controller.list);
  return router;
}
module.exports = { createAuthRouter, createOrdersRouter };
```

`express.Router()`得到可挂载的路由中间件。`router.post('/login', ...)`只声明Router内部路径；此时还没监听端口，也没有在应用挂载。参数从左到右是同一路由的处理链：先确认媒体类型与不支持压缩的边界，再用 `express.json` 在16KiB限额内读JSON，最后调用controller.login。把parser放在Controller之后，request.body就不会按预期存在；同时自己再读同一请求流，也可能读到已消费的数据。

JSON文法和业务输入不同。parser解析出对象后，shared LoginService仍要求仅username/password两个字段，且都是有界字符串；额外role不能让买家变管理员。代码显式验证UTF-8，不把解码替换字符悄悄变成新密码；非JSON415、正文超限413、坏JSON/不合法字段422。

orders Router只注册GET根路径。在该链中，先验Bearer，结合X-Tenant-Id调用数据库resolvePrincipal查成员，再检查orders:read，成功才next到list。主体验证结果放在本请求的request上，不放进全局currentUser变量。登录不要求已有Bearer，而订单必须要求；这由具体注册链决定，不是把全部 `/api/v1/auth/*` 当成永久公共命名空间。

### app.cjs：挂载前缀和全局顺序

```js
// source: express/app.cjs
const express = require('express');
const { randomUUID } = require('node:crypto');
const { createLoginService } = require('../shared/login.cjs');
const { AppError, publicError } = require('../shared/errors.cjs');
const { createController } = require('./controller.cjs');
const { createAuthRouter, createOrdersRouter } = require('./router.cjs');
function createApp({ domain, secret, learningLoginPassword, logger = () => {} }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('case sensitive routing', true);
  app.set('strict routing', true);
  const loginService = createLoginService({ domain, secret, learningLoginPassword });
  const controller = createController({ domain, loginService });
  app.use((request, response, next) => {
    const requestId = randomUUID(), started = Date.now();
    response.set({ 'cache-control': 'no-store', 'x-request-id': requestId });
    response.on('finish', () => logger({ requestId, method: request.method, status: response.statusCode, durationMs: Date.now() - started }));
    next();
  });
  const authRouter = createAuthRouter(controller);
  const ordersRouter = createOrdersRouter({ domain, secret, controller });
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/orders', ordersRouter);
  app.use((request, response, next) => { next(new AppError(404, 'NOT_FOUND', 'Route not found')); });
  // Four parameters identify Express error middleware. Express 5 forwards rejected promises here.
  app.use((error, request, response, next) => {
    if (response.headersSent) { next(error); return; }
    let result;
    if (error instanceof AppError) result = publicError(error);
    else if (error.type === 'entity.too.large') result = { status: 413, body: { error: { code: 'BODY_LIMIT', message: 'JSON body exceeds 16 KiB' } } };
    else if (error.type === 'entity.parse.failed' || error.type === 'entity.verify.failed') result = { status: 422, body: { error: { code: 'VALIDATION', message: 'Malformed JSON or encoding' } } };
    else if (error.status === 415) result = { status: 415, body: { error: { code: 'MEDIA_TYPE', message: 'Use uncompressed UTF-8 application/json' } } };
    else result = publicError(error);
    response.status(result.status).json(result.body);
  });
  return app;
}
module.exports = { createApp };
```

这份应用先加请求ID与no-store，再挂载auth Router和orders Router，最后是404与四参数错误中间件。createApp工厂只组装，`return app`不会自动对外监听。请求链命中一个Handler并发送响应后，应结束该分支；不应再next到404或二次res.json。

前缀计算要写出来：应用挂载 `/api/v1/auth`，Router内部注册 `/login`，所以最终POST路径是 **`/api/v1/auth/login`**。文件名express/router.cjs、函数名login、tags或目录都不会加入URL。把完整路径同时写在app.use和router.post，会得到双前缀；忘记app.use则Router从未接入应用。orders挂载 `/api/v1/orders`、内部GET根路径，对外请求就是 `/api/v1/orders`。

本例开启大小写敏感与严格路由，不能依赖浏览器或框架自动把任意拼写纠正为正确地址。用文中的确切路径发请求，不给login附加斜杠或换成Login。这里的全局处理是请求元数据及错误出口；认证按每条受保护路由显式注册，将来新增管理路由也必须加入认证链，不能因为文件放在auth目录就省掉它。

Express5能把**返回的Promise**拒绝转发给错误中间件。因此async login里的await失败会走末尾 `(error,request,response,next)`。没有return/await的后台Promise、setTimeout回调或独立事件监听器的错误，不会因为文件里有async就自动被接住。错误中间件必须保留四个参数并放在路由之后；`headersSent`后不能再写第二份JSON，交回框架完成连接处理。未知异常对外用通用500，不把密码、token或数据库堆栈输出给用户。

### server.cjs：真正监听与退出

```js
// source: express/server.cjs
const { createDomain } = require('../shared/domain.cjs');
const { createApp } = require('./app.cjs');
function main() {
  const domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  let server;
  try {
    const app = createApp({ domain, secret: process.env.TOKEN_SECRET, learningLoginPassword: process.env.LEARNING_LOGIN_PASSWORD, logger: record => console.log(JSON.stringify(record)) });
    server = app.listen(Number(process.env.EXPRESS_PORT || 3523), '127.0.0.1', () => console.log('Express login/list API listening on http://127.0.0.1:' + server.address().port));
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

这里才调用app.listen，默认绑定127.0.0.1:3523。返回的是Node HTTP Server，所以headersTimeout、requestTimeout与close都在这个对象上设置。15秒requestTimeout约束请求接收阶段，不是每条Service都保证15秒内完成；5秒关停定时器会强制关闭残留连接，也不等于所有外部副作用自动回滚。端口被占用会报告错误，不能启动失败后继续把另一个进程的响应算作本次结果。

## 第三步：启动后，另开终端真正登录

在服务终端执行：

```powershell
npm run start:express
```

显示3523监听后，另开PowerShell7窗口，进入同一个项目根目录。下面重新定义base与本机密码变量，不依赖另一个窗口的局部变量：

```powershell
$base = 'http://127.0.0.1:3523'
$learningPassword = (Get-Content .env | Where-Object { $_ -match '^LEARNING_LOGIN_PASSWORD=' }) -replace '^LEARNING_LOGIN_PASSWORD=', ''
$body = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json -Compress
$login = Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $body
$login.data | Select-Object tokenType, expiresIn, user
$headers = @{ Authorization = "Bearer $($login.data.accessToken)"; 'X-Tenant-Id' = 'tenant-a' }
$orders = Invoke-RestMethod "$base/api/v1/orders?page=1&pageSize=20" -Headers $headers
$orders.data
```

第一请求没有Bearer和租户头，200响应含600秒accessToken与user，命令只显示安全摘要。第二请求从刚返回的token构造Authorization，tenant-a只是选择器，membership仍由后端查。订单结果含items、total、page、pageSize；空列表是正常结果，登录不会创建订单或补库存。

文档4186是阅读网站，Express3523才是API。浏览器地址栏发GET，不能用来测试POST登录。若原生Node或Nest以前创建了订单且共用同一个ORDERS_DB，这里会查到相同数据；这不意味着Express已注册写接口。

## 第四步：用完整Node24 fetch客户端对照

包内已经有下面的完整客户端，不必自己拼一组未定义helper。它读取本机.env、执行登录再读订单；只打印状态、用户和总数。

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

仍在第二个终端执行：

```powershell
$env:DEMO_URL = 'http://127.0.0.1:3523'
node scripts/login-client.mjs
$env:DEMO_URL = $null
```

注意必须设置DEMO_URL，否则客户端默认请求原生Node3520。正常输出为 `Login: 200 Bearer 600 buyer-a` 与 `Orders: 200 total 0`，已有数据时数字会变化。fetch遇401不会自动抛网络错误，所以代码检查response.ok后抛受控说明。不要把代码放进4186网页控制台，它与3523不同源；这里没有为教学开放所有浏览器CORS。将来接网页应配置同源代理或明确来源策略。

## 第五步：失败路径、练习与验收

在PowerShell7用 `Invoke-WebRequest -SkipHttpErrorCheck`观察错误，不只看命令抛异常：

```powershell
$wrong = @{ username = 'buyer-a'; password = 'wrong' } | ConvertTo-Json -Compress
$failure = Invoke-WebRequest "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $wrong -SkipHttpErrorCheck
$failure.StatusCode
$failure.Content
```

错误密码与合法形式的未知账号都应401和相同INVALID_CREDENTIALS；空字段、数字密码、额外role是422；非JSON415、超额413、失败窗口或KDF并发用尽429、未配置本机登录503。登录后选择非成员tenant-b得到403，不带Bearer读订单401。未注册的路径最终404，Express这里没有额外安装一个通用405路由器；不能把任意错误方法响应都假定为405。

故意去掉app.use挂载再请求，观察404；恢复后把parser暂移到Controller后，解释为何正文不再可用，再恢复正确顺序。这是本机练习，别在正在使用的服务上直接改。再尝试以买家token读取另一个租户，确认Router注册正确不等于授权被绕过。最终记录两个200的请求路径、tokenType/有效期、订单范围和失败码，不保存可用token与密码到验收截图。

项目测试和源码入口见包内README。测试通过的范围是本机登录与受保护列表；真实IdP、分布式限流、完整Express订单写入均不在本入口完成。下一课用Koa把同一Controller职责改成ctx与洋葱中间件，比较时保留同样协议，才看得出框架负责了哪一层。

[原生Node登录](./00-从零编写login接口.md) · [下一课：Koa Router登录](./00b-KoaRouter登录接口.md) · [阶段目录](./index.md)
