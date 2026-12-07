---
title: "Node：从零编写login接口，第一次把POST请求接起来"
description: "从文件、路由、正文与Service到用户名密码登录和Bearer访问订单，包含完整核心文件与实际运行步骤。"
track: "backend-business"
stage: "02-Node接口实战"
order: 0
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
  - https://nodejs.org/docs/latest-v24.x/api/crypto.html
---

# Node：从零编写login接口，第一次把POST请求接起来

<MechanismDiagram id="login-credentials-flow" title="login接口：账号密码到可调用API的Token" />

**读图：** 先精确匹配公共POST登录路由，不要求已有Bearer或租户头。输入通过字段、正文和资源预算后，服务端读取本机账号散列，以scrypt校验密码；未知账号与错误密码统一401，成功才签发600秒Token。客户端下一次调用订单时加Bearer与租户选择，成员关系和操作权限仍由后端检查。密码散列不随响应返回，Token也不证明任意租户资格。

本课从“文件放哪里、哪行注册路由、请求体从哪里来”开始。目标是在本机发送 `POST /api/v1/auth/login`，后端验证用户名密码后返回Bearer，再用它读取订单。你只需先会打开终端、运行Node24、读对象与async函数；不要先运行token CLI绕过登录步骤。[下载完整项目](/learning/saas-orders-lab.zip)，所有路径均相对于解压后的实验包根目录。正文给出完整的最小入口文件，依赖的共享实现也在包中，不是复制单个文件就自动拥有所有依赖。

如果连method、path、handler和JSON响应都还陌生，先读[第一个接口与路由入门](../01-业务与接口设计/00-第一个接口与路由入门.md)，用极小route-first只证明命中路由，再回到这里验证真实密码；命中路由的message不等于登录成功。

## 第一步：认清要创建或查看的文件

```text
saas-orders-lab/
  package.json
  .env                         # setup本机生成，不提交
  node/login-first.cjs          # 本课完整最小路由，只教login
  node/server.cjs               # 正式实验入口，另有orders
  shared/body.cjs               # 将有限字节流解析为JSON
  shared/login.cjs              # 校验、预算、查账号、验密码、发token
  shared/password.cjs           # scrypt参数与salt
  shared/domain.cjs             # SQLite credentials与业务数据
  scripts/init-env.cjs
  scripts/setup-login.cjs
  scripts/login-client.mjs
```

如果想手工写入口，在项目根执行 `New-Item -ItemType Directory -Force node`，再 `New-Item -ItemType File -Force node/login-first.cjs`，把下面完整文件粘入保存。下载包已经有文件时直接打开，不要误把其余共享文件清空。`require('../shared/login.cjs')` 中的两个点是从node目录退到包根，再进入shared；Node按模块文件位置解析相对依赖，不是按终端猜路径。


在解压后含 `package.json` 的目录打开PowerShell。它是后端项目目录，不是文档主站目录。新下载第一次执行：

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
npm run build
```

`setup` 生成随机TOKEN_SECRET和LEARNING_LOGIN_PASSWORD，只保存本机.env，不打印值；文件已存在会拒绝覆盖。已有旧.env的读者执行 `npm run setup-login`，它只追加缺失密码字段，不动原密钥、端口、数据库路径；若字段已经存在，即使为空也不擅自替换，请在本机编辑为16至128字符随机值。启动时把密码逐账号转换成独立salt散列；账号已存在就保留原散列，所以后续修改.env不会重置密码。忘记本机密码应保留旧数据库，选择新的ORDERS_DB重新实验，而不是删除正在运行的文件。

后面的请求从.env读取本机密码，赋给变量而不显示。配置文件含明文初始化秘密，数据库保存散列是另一条保护；二者都不能提交仓库或分享到聊天。


## 第二步：写一个完整的原生HTTP登录路由

下面是 `node/login-first.cjs` **完整文件**。保存后执行 `node --env-file=.env node/login-first.cjs`。它监听127.0.0.1:3520，只注册login；验证完本节后按Ctrl+C停止它，下一步改启动包含orders的入口。两个程序不能同时占3520。

```js
// source: node/login-first.cjs
const http = require('node:http');
const { createDomain } = require('../shared/domain.cjs');
const { createLoginService } = require('../shared/login.cjs');
const { readJson } = require('../shared/body.cjs');
const { publicError } = require('../shared/errors.cjs');
function createLoginServer(options) {
  const service = createLoginService(options);
  const server = http.createServer(async (request, response) => {
    function send(status, body) {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      response.end(JSON.stringify(body));
    }
    try {
      const url = new URL(request.url, 'http://localhost');
      if (request.method !== 'POST' || url.pathname !== '/api/v1/auth/login') {
        send(404, { error: { code: 'NOT_FOUND', message: 'Use POST /api/v1/auth/login' } }); return;
      }
      const body = await readJson(request);
      const data = await service.login(body, request.socket.remoteAddress);
      send(200, { data });
    } catch (error) { const result = publicError(error); send(result.status, result.body); }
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


`createServer` 注册每个请求到来时运行的handler，`listen` 才开始监听端口。handler里的request.method是客户端方法，URL.pathname是去掉查询字符串后的路径；两项都匹配才进入登录分支。写 `POST` 是因为客户端提交凭证进行验证，不是读取可缓存资源；不能把密码放GET查询参数。`response.writeHead` 设置状态与媒体类型，`response.end` 才完成正文，否则客户端会一直等待。

读body、校验密码、签发token都可能失败，必须用try/catch把异常变成有状态码的JSON，不能让Promise拒绝逃出回调。`await readJson` 得到输入对象，`await service.login` 得到登录结果，两行分别负责协议和业务。send只被一条分支调用一次，404后立即return，防止重复写响应头。

Express中的 `app.post('/api/v1/auth/login', handler)` 对应这里的method/path条件与handler注册；Express可以自动路由匹配，但仍需要有限JSON解析、Service验证和错误处理。它不是写app.post就自动登录成功，更不能把任意username直接交给签发器。本例保持原生HTTP，让第一次请求链看得见。

## 第三步：明白body如何从网络变成对象

下面是 `shared/body.cjs` **完整文件**，最小入口和完整订单入口共用。不要在每个data chunk中JSON.parse，因为网络分片可能把JSON或中文字符切开；先累计字节且限额，再严格UTF-8解码，最后解析JSON。超额立即拒绝并停止积累，后续字节只排空，连接另受超时约束。

```js
// source: shared/body.cjs
const { TextDecoder } = require('node:util');
const { AppError, fail } = require('./errors.cjs');
const BODY_LIMIT = 16 * 1024;
function readJson(request) {
  if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers['content-type'] || '')) { request.resume(); fail(415, 'MEDIA_TYPE', 'Use application/json'); }
  return new Promise((resolve, reject) => {
    let size = 0, chunks = [], tooLarge = false;
    request.on('data', chunk => {
      size += chunk.length;
      if (size > BODY_LIMIT && !tooLarge) { tooLarge = true; chunks = []; reject(new AppError(413, 'BODY_LIMIT', 'JSON body exceeds 16 KiB')); }
      else if (!tooLarge) chunks.push(chunk);
    });
    request.on('aborted', () => reject(new Error('Request aborted')));
    request.on('error', reject);
    request.on('end', () => {
      try {
        if (tooLarge) return;
        let text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)); }
        catch { fail(422, 'VALIDATION', 'Body must contain valid UTF-8'); }
        try { resolve(JSON.parse(text)); } catch { fail(422, 'VALIDATION', 'Malformed JSON'); }
      } catch (error) { reject(error); }
    });
  });
}
module.exports = { readJson, BODY_LIMIT };
```


`Content-Type: application/json` 告诉服务端如何解释字节，不是安全证明；成功JSON.parse只保证文法，不保证username/password存在。后面validateLogin会要求对象和两字段白名单。没有配置密码时服务返回503，不会拿一个通用示例密码尝试登录。

## 第四步：Service验证以后才签发token

以下 `shared/login.cjs` 是**完整文件**，依赖包内auth、password、validation、errors模块和domain提供的凭证仓库。进入login的input来自上一段解析结果。validateLogin先拒绝多余role、非字符串密码和长度越界；enabled只控制功能是否配置。enter负责有界尝试，try中的getCredential查询数据库，derivePassword用同一salt计算，只有匹配才调用issueToken。

```js
// source: shared/login.cjs
const { randomBytes, timingSafeEqual } = require('node:crypto');
const { issueToken, secretValue } = require('./auth.cjs');
const { derivePassword } = require('./password.cjs');
const { object } = require('./validation.cjs');
const { fail } = require('./errors.cjs');
function validateLogin(input) {
  object(input, ['username', 'password']);
  if (typeof input.username !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(input.username)) fail(422, 'VALIDATION', 'Invalid username');
  if (typeof input.password !== 'string' || input.password.length < 1 || input.password.length > 128) fail(422, 'VALIDATION', 'password requires 1..128 characters');
  return { username: input.username, password: input.password };
}
function createLoginService({ domain, secret, learningLoginPassword, now = Date.now }) {
  secretValue(secret);
  const enabled = typeof learningLoginPassword === 'string' && learningLoginPassword.length > 0;
  if (enabled) domain.seedCredentials(learningLoginPassword);
  // Unknown users still perform the same scrypt work; this is not a timing-proof IdP.
  const dummy = { salt: randomBytes(16).toString('hex'), password_hash: randomBytes(64).toString('hex') };
  const buckets = new Map();
  let inFlight = 0;
  function enter(client) {
    const timestamp = now();
    for (const [key, bucket] of buckets) if (bucket.resetAt <= timestamp && bucket.reserved === 0) buckets.delete(key);
    const key = typeof client === 'string' ? client.slice(0, 128) : 'local';
    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= 64) fail(429, 'LOGIN_LIMIT', 'Too many login attempts; retry later');
      bucket = { failures: 0, reserved: 0, resetAt: timestamp + 60000 }; buckets.set(key, bucket);
    }
    if (bucket.failures + bucket.reserved >= 5 || inFlight >= 2) fail(429, 'LOGIN_LIMIT', 'Too many login attempts; retry later');
    bucket.reserved++; inFlight++;
    return succeeded => { bucket.reserved--; inFlight--; if (!succeeded) bucket.failures++; };
  }
  async function login(input, client) {
    const { username, password } = validateLogin(input);
    if (!enabled) fail(503, 'LOGIN_UNAVAILABLE', 'Configure local learning login before using this endpoint');
    const release = enter(client);
    let succeeded = false;
    try {
      const account = domain.getCredential(username);
      const stored = account || dummy;
      const derived = await derivePassword(password, stored.salt);
      const expected = Buffer.from(stored.password_hash, 'hex');
      const matched = expected.length === derived.length && timingSafeEqual(expected, derived);
      if (!account || !matched) fail(401, 'INVALID_CREDENTIALS', 'Invalid username or password');
      succeeded = true;
      return { accessToken: issueToken(account.subject, secret), tokenType: 'Bearer', expiresIn: 600, user: { id: account.subject, username: account.username } };
    } finally { release(succeeded); }
  }
  return { login };
}
module.exports = { createLoginService, validateLogin };
```


密码散列不是普通SHA256。`shared/password.cjs` 使用scrypt的N=16384、r=8、p=1和64字节输出，每账号随机16字节salt；登录验证走异步libuv线程池，Service在提交昂贵任务前限制并发。首次三账号初始化使用同步散列，发生在启动期，不在每个HTTP请求重复。参数是本机教学基线，生产需要按机器和安全策略评估，不承诺通用强度。

credentials表只保存username、subject、salt和password_hash。salt可以公开，但不同账号的salt使相同密码散列不同；验证时取出旧salt重算，不会每次生成新salt。输入密码与hash不应直接字符串比较，派生后使用固定长度timingSafeEqual。数据库初始化的INSERT OR IGNORE使重启不重设账号，令牌仍只有600秒有效期，服务没有refresh token或生产登录会话管理。

现在停止最小服务，执行 `npm run start:node`，设置请求目标 `$base = 'http://127.0.0.1:3520'`。完整入口在验证已有Bearer之前有一个精确login例外，概念上是“此处改为验证用户名密码”，并非“所有auth路径无需验证”。只有health GET与login POST公开；其余订单请求照常走Bearer和tenant。最小服务不含orders，继续请求订单必须启动完整入口。


## 第五步：真的发出POST，再带Bearer读取订单

服务终端保持运行，在第二个PowerShell窗口进入同一项目目录。浏览器地址栏发的是GET，不能测试这个POST；文档预览端口4186也不是后端端口。以下请求无需先准备token或tenant，base也要在这个新窗口定义：

```powershell
$base = 'http://127.0.0.1:3520'
$learningPassword = (Get-Content .env | Where-Object { $_ -match '^LEARNING_LOGIN_PASSWORD=' }) -replace '^LEARNING_LOGIN_PASSWORD=', ''
$body = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json
$login = Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $body
$login.data | Select-Object tokenType, expiresIn, user
$headers = @{ Authorization = "Bearer $($login.data.accessToken)"; 'X-Tenant-Id' = 'tenant-a' }
$orders = Invoke-RestMethod "$base/api/v1/orders" -Headers $headers
$orders.data
```

登录HTTP200，data里有accessToken、tokenType为Bearer、expiresIn为600秒，以及user的id/username。命令只显示安全摘要，不打印可用token。第二次请求从返回对象取accessToken拼接Bearer头，tenant-a则是当前业务空间选择器。订单列表HTTP200并返回items/total/page/pageSize。没有订单时total为0完全正常，登录不应偷偷创建订单或改变库存。

想用fetch，可以运行包内 `node scripts/login-client.mjs`。下面是完整文件，或保存同样内容到项目根 `client.mjs` 并以Node24执行 `node client.mjs`。它在本机读取.env；**不要粘贴进4186文档页面的浏览器控制台**，那会涉及跨域。真实前端可以通过同源后端/proxy后使用相对路径，本项目没有为了教学随意开放CORS。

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


预期摘要为 `Login: 200 Bearer 600 buyer-a` 和 `Orders: 200 total 0`（已有订单时数字不同）。fetch收到401不会自动抛网络异常，所以程序先检查response.ok再读业务结果。不要把整个login对象直接console.log到共享日志。


## 第六步：把失败也作为接口的一部分

| 观察结果 | 发生原因 | 下一步 |
| --- | --- | --- |
| 404或401，地址栏访问login | 实际发出GET或路径写错 | 用POST，核对完整路径 |
| 422 VALIDATION | 缺字段、类型错误、空密码、额外role等 | 修改请求，不原样无限重试 |
| 413 BODY_LIMIT | 请求正文大于16KiB | 缩小输入；不把大文件当登录正文 |
| 401 INVALID_CREDENTIALS | 用户不存在或密码错误 | 统一提示，核对本机初始化值 |
| 503 LOGIN_UNAVAILABLE | 服务没有配置登录密码 | 执行setup-login后重启 |
| 429 LOGIN_LIMIT | 本机失败窗口或并发预算用尽 | 停止重试，等待一分钟或降低并发 |
| 登录200，订单403 | token有效但tenant没有成员关系 | 选择有membership的工作空间 |

账号名校验允许规范字符串，不只允许三个已知名字；因此nobody与错密码都会经历散列计算并统一401，避免直接用“用户不存在”泄露账号枚举。未知账号用同样参数的dummy scrypt。这里没有宣称严格恒定总响应时长，数据库、调度和网络仍会变化。服务端日志只记录请求ID、方法、状态和耗时，不能输出password、散列、Authorization或accessToken。

限流按服务端socket的remoteAddress计数，不相信客户端X-Forwarded-For。每地址一分钟最多五次失败，运行中的验证也占用预约名额；进程最多两个scrypt任务并行，最多64个地址桶，没有无界排队。两套进程各自计数，重启会清空窗口；它适合本机学习，未替代生产共享限流、反代信任配置、账号锁定、MFA或审计告警。错误请求也需资源限制，不能因为异步就无限提交昂贵散列。

## 最后自己验收

先正确登录并读订单，再把password改为wrong，期望401；把username改为nobody也应同样401。加入role字段应422，不能得到仓管身份。连续五次错密码后第六次应429，别把这个限制误认为服务损坏。停止再启动服务，用原密码仍能登录；仅修改.env为另一密码不会重设已保存散列。

运行 `npm test` 能看到Node/Nest真实HTTP的登录、未知用户、错密码、限流、并发、散列不含明文、重启保留以及token访问订单检查；`npm run smoke:cli` 从真实子进程验证启动与客户端文件。本地HS256发行器仍是教学issuer，没有生产SSO/OIDC联调；登录成功也没有赋予所有tenant或任意路由权限，订单还会继续检查membership、role、buyerId、版本与状态。


---

[本阶段索引](./index.md) · [下一课：原生HTTP路由与协议](./01-原生HTTP路由与协议.md) · [NestJS写法对照](../03-NestJS接口实战/00-从零编写login接口.md)

