# SaaS 订单：Node / NestJS 共享业务实验

基线为 Node **24.x**（本次运行 24.18.0）、TypeScript **5.9.3** 和 NestJS **11.2.12**。独立 npm 锁文件固定依赖；不会修改文档主站清单。Node 入口只使用标准库，Nest 入口使用本目录依赖。SQLite 由 `node:sqlite` 提供。Python 是另一套独立实验，运行方式见 `python/` 自己的说明。

## 安装与启动

在这个 README 所在目录执行：

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm run setup
npm run build
npm test
```

`setup` 以独占写入方式创建 `.env`，生成随机32字节fixture签名密钥和随机24字节hex学习密码，均不打印；已有文件不会覆盖。旧版.env执行 `npm run setup-login` 只补缺失的LEARNING_LOGIN_PASSWORD，不改其余值。字段已存在但为空时请本机编辑为16..128字符随机值，未配置登录503。密钥和初始化密码只留在本机文件，勿提交。所有命令当前目录均为项目根。

启动任选一套，或开两个终端同时启动：

```powershell
npm run start:node
# 另一个终端
npm run start:nest
```

默认地址为 `http://127.0.0.1:3520`（Node）和 `http://127.0.0.1:3521`（Nest）。两套入口默认共用 `.data/orders.sqlite`，因此能在 Node 创建、在 Nest 查询。想分别演练时，设置不同的 `ORDERS_DB`。只监听 loopback，避免把本地 fixture 当生产公共服务。服务没有管理 UI。

## 最小可验证流程

先完成用户名密码登录。保持服务运行，在第二个PowerShell终端进入项目根并执行（Nest将base改3521）：

```powershell
$base = 'http://127.0.0.1:3520'
$learningPassword = (Get-Content .env | Where-Object { $_ -match '^LEARNING_LOGIN_PASSWORD=' }) -replace '^LEARNING_LOGIN_PASSWORD=', ''
$loginBody = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json
$login = Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody
$buyer = $login.data.accessToken
$login.data | Select-Object tokenType, expiresIn, user
$warehouseBody = @{ username = 'warehouse-a'; password = $learningPassword } | ConvertTo-Json
$warehouse = (Invoke-RestMethod "$base/api/v1/auth/login" -Method Post -ContentType 'application/json' -Body $warehouseBody).data.accessToken
$headers = @{ Authorization = "Bearer $buyer"; 'X-Tenant-Id' = 'tenant-a'; 'Idempotency-Key' = 'manual-order-1' }
$body = '{"items":[{"skuId":"sku-1","quantity":1}]}'
$order = (Invoke-RestMethod "$base/api/v1/orders" -Method Post -Headers $headers -ContentType 'application/json' -Body $body).data
$order
# 同一幂等键重试，返回相同id，不再扣库存
(Invoke-RestMethod "$base/api/v1/orders" -Method Post -Headers $headers -ContentType 'application/json' -Body $body).data.id
```

login不要求已有Authorization或X-Tenant-Id，输入只有username/password；密码验证成功才返回HTTP200 `{data:{accessToken,tokenType:'Bearer',expiresIn:600,user:{id,username}}}`。不要输出完整accessToken。浏览器地址栏GET不能测试POST；文档4186与后端3520/3521不同。可用 `node scripts/login-client.mjs` 在Node24读取本机.env完成login→orders；Nest先在当前终端设置 `$env:DEMO_URL='http://127.0.0.1:3521'`。不要粘贴进文档页浏览器控制台，本项目未配置跨域开放。

SQLite credentials每账号独立随机salt+scrypt散列，首次seed才写入，重启不重置；改变.env不是重置密码。当前三账号共用本机随机初始化密码是教学简化，没有注册、找回密码、MFA或生产SSO。错密码与未知账号同401，非法字段422，16KiB限额413；每socket地址一分钟最多5次失败，进程最多2次scrypt并行、64个桶，超限429，无无界等待队列。参数N16384/r8/p1/maxmem32MiB为本机锁定教学基线，不宣称生产推荐。启动期同步初始化与请求期异步验证分开；生产共享限流、参数升级、凭证轮换另需实现。密码/散列/token不得写服务日志。

最简路由完整文件是 `node/login-first.cjs`，用 `node --env-file=.env node/login-first.cjs` 单独运行；它只有login，必须停止后换 `npm run start:node` 才能读orders。Nest登录核心完整文件为 `nest/auth.ts`，Module注册在 `nest/app.ts`。旧 `scripts/token.cjs` 保留为受信本机开发工具，读者主流程现在使用真实login。

订单初始 `status=pending_payment`、`version=1`、`totalMinor=1990`，金额单位为分。fixture 每租户有 `sku-1` 两件。客户端只能传 SKU 和数量，不能传价格、归属、租户字段或最终状态。

普通用户无法请求“付款成功”。下面的命令是**持有本机数据库写权限的管理员测试适配器**，在独立终端直接调用受信领域方法；它不是支付网关，也没有公共 HTTP 入口：

```powershell
npm run pay:fixture -- tenant-a $order.id manual-payment-1 manual-event-1 1990
```

返回 `paid/version=2`。同事件同载荷或同支付编号的新事件不会再次增加版本。然后继续真实 HTTP：

```powershell
$warehouseHeaders = @{ Authorization = "Bearer $warehouse"; 'X-Tenant-Id' = 'tenant-a' }
$shipped = (Invoke-RestMethod "$base/api/v1/orders/$($order.id)/ship" -Method Post -Headers $warehouseHeaders -ContentType 'application/json' -Body '{"expectedVersion":2}').data
$completed = (Invoke-RestMethod "$base/api/v1/orders/$($order.id)/receive" -Method Post -Headers $headers -ContentType 'application/json' -Body '{"expectedVersion":3}').data
$completed.status
```

结果为 `completed/version=4`。测试令牌 10 分钟过期，需要重新颁发；生产不能让普通客户端拥有签名密钥。仓管与买家必须使用各自身份。示例不提供可修改角色的 HTTP 接口。

完整自动演练也可运行 `npm run demo`；针对 Nest 在当前终端设置 `$env:DEMO_URL='http://127.0.0.1:3521'` 后再执行。demo 会消耗一件库存，默认2件允许分别执行一次。第三次若库存不足应返回409，不能为了“演示成功”自动恢复数据库。想重新演练，用新的 `ORDERS_DB` 路径启动服务与 CLI；正在运行时不要删除数据库。

## 协议与文件

| 路由 | 权限 | 资源规则 |
| --- | --- | --- |
| GET /health | 公共 | 不访问订单 |
| POST /api/v1/auth/login | 公共凭证入口 | 验username/password后发短期Bearer |
| GET /api/v1/orders | orders:read | 买家只看自己，仓管看所选租户 |
| POST /api/v1/orders | orders:create | Idempotency-Key，items数组 |
| GET /api/v1/orders/:id | orders:read | tenant + buyerId/warehouse |
| POST /api/v1/orders/:id/cancel | orders:cancel | 仅本人，待付款，expectedVersion |
| POST /api/v1/orders/:id/ship | orders:ship | 仓管，同租户，已付款，expectedVersion |
| POST /api/v1/orders/:id/receive | orders:receive | 仅本人，已发货，expectedVersion |

受保护订单请求必须包含 `Authorization: Bearer ...` 与 `X-Tenant-Id`；公共login POST改为验证username/password，不要求已有token或tenant。`buyer-a` 是 tenant-a 买家；`buyer-b` 同时是 tenant-a/tenant-b 买家；`warehouse-a` 是 tenant-a 仓管。请求头只是租户选择器，服务端 membership 才决定可选租户。列表支持 `page=1&pageSize=20`，pageSize最大100；没有跨租户管理列表。

成功响应 `{data: ...}`；错误 `{error:{code,message}}`。无凭证/过期/伪造401，无路由权限/无membership403，他人或其他租户资源404，状态/版本/库存/幂等冲突409，参数422，非JSON415，超过16KiB413。首次创建201，同键重放200，返回事务中保存的原创建响应快照；付款或取消后重放仍为初始状态和version=1，查询详情才得到当前状态。列表total是数量，订单totalMinor才是金额。

- `shared/auth.cjs`：固定 issuer/audience 的 HS256 **本地 fixture**，先验签再验声明。`shared/login.cjs` 验证密码后才调用issuer，`shared/password.cjs` 定义salt+scrypt。API从SQLite `memberships` 查询角色及active状态，领域写事务内再次重查，因此撤销后旧token/旧principal都会被拒绝。角色与权限映射仍为教学固定表，没有通用RBAC管理HTTP或OIDC客户端。
- `shared/validation.cjs`、`shared/body.cjs`：输入白名单、规范化、16KiB UTF-8 JSON读取；Node/Nest共用。
- `shared/domain.cjs`：SQLite schema/seed、服务器计价、库存条件更新、幂等、资源范围、状态机、版本、audit、outbox、受信支付去重。
- `node/server.cjs`：原生HTTP真实入口；路由表和失败响应。
- `nest/app.ts`：DI模块、DTO、三个全局Guard、Controller/Service、ValidationPipe及安全异常映射；`nest/main.ts` 启动与关闭。
- `scripts/token.cjs`、`scripts/pay-fixture.cjs`：本地管理员工具；`scripts/demo.cjs` 可重复检查协议，但每个新订单都会预占库存。
- `test/*.test.cjs`：真实监听随机端口的HTTP测试、独立SQLite连接竞争、事务故障注入。测试只创建自身临时目录。

## 事务范围与教学边界

创建的库存、订单、幂等、audit、outbox位于同一个 `BEGIN IMMEDIATE` 事务；取消将状态变更和释放库存放入同一事务；付款的事件去重和支付关联也在事务中。事务回调不允许跨网络 `await`。SQLite采用WAL与5秒busy_timeout，仍只有一个写入者，不等于PostgreSQL行锁或多地域高可用。`DatabaseSync` 会占用当前JS线程；本项目用于观察正确性，未做吞吐压测。

取消后迟到成功款保留 `cancelled` 并标记 `refund_pending`，写 `PaymentRefundRequested` outbox记录。**没有真实退款执行器**。outbox只有待处理记录，没有真实MQ投递、消费者或“恰好一次”承诺；同订单第二个不同支付编号本地实现返回409，真实多付应接退款/人工对账流程。这里不实现运费、税、部分发货、库存预占到期、退款完成、币种转换或完整商品目录。

本目录另有可选 `postgres/schema.sql` 与 `compose.yml`（由配套数据库章节提供），用于比较 PostgreSQL/Redis 设计。当前 JS/TS 运行代码**仍连接SQLite**，compose不提供自动数据库切换；PostgreSQL、Redis、SSO/OIDC、真实消息队列、真实支付均未联调。请先完成本地验收，再按数据库与集成课程实施迁移，不能把文件存在当作接入通过。

新数据库直接包含response_json快照列；重启保留订单、快照与membership撤销状态。早期空幂等表缺列可安全补列，已有幂等记录却没有原创建快照则拒绝启动，提示保留旧文件用于导出并使用新ORDERS_DB，不能拿当前状态伪造历史。本项目没有生产迁移账本，不支持旧sku字段历史数据自动转换，完整下载包从新文件起步。

## 验证

`npm test` 先严格编译Nest，再串行执行全部测试；`npm run check:lessons` 在完整仓库中运行正文独立JS实验并核对12课源码片段；完整永驻文件以 `// source:` 标明，由实际子进程/HTTP测试覆盖，不用eval卡住检查器。独立源码ZIP不含站点文稿时明确跳过文稿检查。`npm run smoke:cli` 在临时数据库分别启动真实Node/Nest子进程，验证setup防覆盖、密码登录客户端→orders、token工具、完整demo、支付CLI去重与原快照重放，结束后关闭进程并清理自身目录，不消耗你的.data库存。课程下载入口为 `/learning/saas-orders-lab.zip`。

官方参考：[Node HTTP](https://nodejs.org/docs/latest-v24.x/api/http.html)、[Node SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html)、[Nest请求生命周期](https://docs.nestjs.com/faq/request-lifecycle)、[Nest ValidationPipe](https://docs.nestjs.com/techniques/validation)。版本与API于2026-12-07核验。
