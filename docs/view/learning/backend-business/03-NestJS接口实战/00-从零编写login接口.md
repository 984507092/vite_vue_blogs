---
title: "NestJS：从零编写login接口，把路由连到Service"
description: "从文件、路由、正文与Service到用户名密码登录和Bearer访问订单，包含完整核心文件与实际运行步骤。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 0
date: 2026-12-07
sources:
  - https://docs.nestjs.com/controllers
  - https://docs.nestjs.com/security/authentication
  - https://docs.nestjs.com/techniques/validation
---

# NestJS：从零编写login接口，把路由连到Service

<MechanismDiagram id="login-credentials-flow" title="login接口：账号密码到可调用API的Token" />

**读图：** 先精确匹配公共POST登录路由，不要求已有Bearer或租户头。输入通过字段、正文和资源预算后，服务端读取本机账号散列，以scrypt校验密码；未知账号与错误密码统一401，成功才签发600秒Token。客户端下一次调用订单时加Bearer与租户选择，成员关系和操作权限仍由后端检查。密码散列不随响应返回，Token也不证明任意租户资格。

本课专门回答第一次写Nest接口的操作问题：文件放哪、Controller前缀怎样拼路径、Body怎样到Service、登录为什么不要求已有token、如何启动并发请求。目标是完成真实用户名密码登录，取回Bearer并读订单。先安装Node24即可跟着完整包运行；TS装饰器细节可以在后续课补。[下载完整项目](/learning/saas-orders-lab.zip)，所有路径相对于解压后含package.json的目录。

若尚未区分method、path和handler，先读[第一个接口与路由入门](../01-业务与接口设计/00-第一个接口与路由入门.md)，再回来看Nest怎样把相同HTTP动作声明成装饰器。最小路由命中实验不发token，本课会实际验证密码。

## 第一步：在正确目录准备项目

```text
saas-orders-lab/
  nest/main.ts                 # 创建数据库、应用、监听端口
  nest/app.ts                  # Module注册、Guard、Pipe、Filter
  nest/auth.ts                 # 本课完整DTO/Service/Controller
  shared/login.cjs             # Node/Nest同一密码验证用例
  shared/password.cjs          # salt与scrypt
  shared/domain.cjs            # SQLite凭证与订单
  scripts/login-client.mjs
  tsconfig.json
  package-lock.json
  .env                         # 仅本机生成
```

准备手写文件时，在包根执行 `New-Item -ItemType Directory -Force nest`、`New-Item -ItemType File -Force nest/auth.ts`，把下一节完整内容粘入保存。下载包已有文件可直接阅读，所有依赖与锁文件已提供，不要求全局安装Nest CLI。`nest/main.ts` 是源文件，tsc把它输出为dist/main.js，实际启动Node读取后者；改TS之后必须重新build，否则旧JS仍在提供接口。


在解压后含 `package.json` 的目录打开PowerShell。它是后端项目目录，不是文档主站目录。新下载第一次执行：

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
npm run build
```

`setup` 生成随机TOKEN_SECRET和LEARNING_LOGIN_PASSWORD，只保存本机.env，不打印值；文件已存在会拒绝覆盖。已有旧.env的读者执行 `npm run setup-login`，它只追加缺失密码字段，不动原密钥、端口、数据库路径；若字段已经存在，即使为空也不擅自替换，请在本机编辑为16至128字符随机值。启动时把密码逐账号转换成独立salt散列；账号已存在就保留原散列，所以后续修改.env不会重置密码。忘记本机密码应保留旧数据库，选择新的ORDERS_DB重新实验，而不是删除正在运行的文件。

后面的请求从.env读取本机密码，赋给变量而不显示。配置文件含明文初始化秘密，数据库保存散列是另一条保护；二者都不能提交仓库或分享到聊天。


## 第二步：完整写出DTO、Service和Controller

下面是 `nest/auth.ts` **完整文件**，可直接保存到包内同名位置。它不是单独一个可以node执行的TS项目，还要由下一步Module注册，并依赖包内装饰器编译配置和共享登录Service。完整包已经补齐这些文件。

```ts
// source: nest/auth.ts
import { Body, Controller, HttpCode, Inject, Injectable, Post, Req, SetMetadata } from '@nestjs/common';
import { IsString, Length, Matches } from 'class-validator';
import type { Request } from 'express';
export const LOGIN = 'LOGIN_SERVICE';
// Same metadata key consumed by the global guards in app.ts.
const Public = () => SetMetadata('public', true);
export class LoginDto {
  @IsString() @Matches(/^[a-zA-Z0-9_-]{1,64}$/) username!: string;
  @IsString() @Length(1, 128) password!: string;
}
type LoginCore = { login(input: LoginDto, client: string | undefined): Promise<unknown> };
@Injectable()
export class AuthService {
  constructor(@Inject(LOGIN) private readonly loginCore: LoginCore) {}
  login(body: LoginDto, client: string | undefined) { return this.loginCore.login(body, client); }
}
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}
  @Post('login') @HttpCode(200) @Public()
  async login(@Body() body: LoginDto, @Req() request: Request) {
    return { data: await this.service.login(body, request.socket.remoteAddress) };
  }
}
```


`@Controller('api/v1/auth')` 提供前缀，`@Post('login')` 提供方法与子路径，合起来是 `POST /api/v1/auth/login`。当前应用没有再设置globalPrefix，因而不能额外加一个api或v1。方法名login只是TS方法名，外部URL由装饰器决定。浏览器地址栏只发送GET，就算路径正确也不会命中@Post。

`@Body() body: LoginDto` 从共享JSON读取器生成的request.body提取输入；`@Req` 是当前请求对象，用于获取真实socket地址做本机预算。class-validator元数据供ValidationPipe检查username格式、password类型与长度，且全局白名单拒绝额外role。TS类型本身不能替代运行时检查，网络JSON仍可能是null、字符串数字或恶意额外字段。

AuthController不计算散列，只调用注入的AuthService；AuthService把请求转发给LOGIN_SERVICE用例。这个简单分层让Node与Nest复用同一密码规则，不会发生一个框架允许弱校验、另一个框架接受任意username。`await` 很重要：必须等密码验证成功后才能包裹data返回，不能先发200再在后台发现密码错误。`@HttpCode(200)` 覆盖Nest对普通POST默认201，因为登录不是创建订单资源。

## 第三步：注册到Module，缺这步路由不会出现

下面是 `nest/app.ts` 的应用工厂内**完整注册段摘录**，不是整个app.ts文件；使用同文件导入的AuthController、AuthService、LOGIN、共享createLoginService及原订单对象。下载包提供完整app.ts。新建auth.ts后如果忘记加入controllers，HTTP仍404；忘记provider则容器创建时报告无法解析依赖。

```ts
// source: nest/app.ts
  const loginCore = createLoginService(options);
  const module = { module: AppModule, controllers: [OrdersController, HealthController, AuthController], providers: [
    { provide: LOGIN, useValue: loginCore }, AuthService,
    { provide: DOMAIN, useValue: options.domain }, { provide: SECRET, useValue: options.secret }, OrdersService,
    { provide: APP_GUARD, useClass: AuthenticationGuard }, { provide: APP_GUARD, useClass: PermissionGuard }, { provide: APP_GUARD, useClass: JsonBodyGuard }
  ] };
```


createLoginService在应用启动时接收domain、secret和learningLoginPassword，凭证首次以salt+scrypt初始化；LOGIN的useValue把这个已经创建的用例交给容器。AuthService通过Inject(LOGIN)取出它。DOMAIN与SECRET继续服务于原订单和认证Guard，没有把密码放进Controller全局变量，更不会把输入username直接签成token。

全局AuthenticationGuard与PermissionGuard读取同一个public元数据键。@Public只挂在login方法，告诉这两个Guard“这里改由用户名密码验证”，否则新用户在拿token之前就401形成死循环。JsonBodyGuard仍然读取有限正文，ValidationPipe仍然检查DTO；Public不等于取消所有验证。健康方法是另一个明确公共例外，订单Controller没有Public，不能因为把AuthController公开就顺带开放订单。

默认Express body parser在本项目关闭，JsonBodyGuard使用共享16KiB读取器；它在认证/权限Guard之后，在Controller参数Pipe之前。login跳过前两个身份Guard，仍经过第三个读取器。其他Nest项目若保留平台parser，顺序会不同；不要把本例有意设计误当框架默认。

## 第四步：Service怎样查账号与验证密码

共享 `shared/login.cjs` 的login方法先做字段白名单，再拿预算、从SQLite查credentials，异步scrypt重算并比较，匹配才调用issueToken。以下是**完整方法摘录**，它位于createLoginService闭包，依赖validateLogin、enter、domain等上下文，不可孤立粘贴运行；[Node对照课](../02-Node接口实战/00-从零编写login接口.md)展示共享文件全文，下载包也可直接打开。

```js
// source: shared/login.cjs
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
```


数据库记录不是明文密码：每账号独立随机salt，保存64字节scrypt输出的hex。重启只插缺失账号，不覆盖已有散列，所以更改初始化环境变量不等于改密码；忘记密码应保留旧文件并选新ORDERS_DB重新学习。salt用于重复计算同一校验值，不能在每次验证时随机换salt。未知账号也执行同参数dummy scrypt并统一401，仍不宣称整个系统严格恒时。

当前JS/TS实验固定scrypt参数N=16384、r=8、p=1、maxmem=32MiB；这只是锁定的本机教学基线，maxmem是API内存上限，不等于每次实际工作区大小。它未声称适用于生产的推荐强度；不同栈实验若参数不同，不能交换散列后仍期待校验一致。生产应记录算法版本与参数，并制定升级和重置策略，此处尚未实现该迁移流程。

命令 `npm run start:nest` 启动dist/main.js，默认监听 `http://127.0.0.1:3521`。另一个PowerShell窗口先设 `$base = 'http://127.0.0.1:3521'`。若刚修改auth.ts或app.ts，先Ctrl+C停止，再 `npm run build` 后重启；看到旧输出时检查旧进程，而不是随便关闭校验。


## 第五步：真的发出POST，再带Bearer读取订单

服务终端保持运行，在第二个PowerShell窗口进入同一项目目录。浏览器地址栏发的是GET，不能测试这个POST；文档预览端口4186也不是后端端口。以下请求无需先准备token或tenant，base也要在这个新窗口定义：

```powershell
$base = 'http://127.0.0.1:3521'
$learningPassword = (Get-Content .env | Where-Object { $_ -match '^LEARNING_LOGIN_PASSWORD=' }) -replace '^LEARNING_LOGIN_PASSWORD=', ''
$body = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json
$login = Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $body
$login.data | Select-Object tokenType, expiresIn, user
$headers = @{ Authorization = "Bearer $($login.data.accessToken)"; 'X-Tenant-Id' = 'tenant-a' }
$orders = Invoke-RestMethod "$base/api/v1/orders" -Headers $headers
$orders.data
```

登录HTTP200，data里有accessToken、tokenType为Bearer、expiresIn为600秒，以及user的id/username。命令只显示安全摘要，不打印可用token。第二次请求从返回对象取accessToken拼接Bearer头，tenant-a则是当前业务空间选择器。订单列表HTTP200并返回items/total/page/pageSize。没有订单时total为0完全正常，登录不应偷偷创建订单或改变库存。

想用fetch，先在当前终端设置 `$env:DEMO_URL='http://127.0.0.1:3521'`，再运行包内 `node scripts/login-client.mjs`。下面是完整文件，或保存同样内容到项目根 `client.mjs` 并以Node24执行 `node client.mjs`。它在本机读取.env；**不要粘贴进4186文档页面的浏览器控制台**，那会涉及跨域。真实前端可以通过同源后端/proxy后使用相对路径，本项目没有为了教学随意开放CORS。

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


Nest的fetch目标需在终端先设 `$env:DEMO_URL='http://127.0.0.1:3521'`，再 `node scripts/login-client.mjs`；代码文件默认3520是Node入口，环境变量用于选择本节Nest。不要把文档4186端口和服务3521混用。真实前端的同源/proxy配置是另外一层，当前实验不依赖浏览器CORS。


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

[本阶段索引](./index.md) · [下一课：Module与DI共享领域](./01-Module与DI共享领域.md) · [Node写法对照](../02-Node接口实战/00-从零编写login接口.md)

