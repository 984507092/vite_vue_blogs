# Python SaaS Orders Lab

这是单进程、本机学习的 FastAPI + SQLite 登录与订单 API。HTTP 与 Node/Nest 参考共享业务协议，Python 代码和依赖独立；不从旁边 JS/TS 项目导入实现。第一次写接口先看课程00和 `lesson_login/main.py` 的完整直接注册入口，再使用 `app/main.py` 完整应用。

固定基线：Python `>=3.12,<3.15`（本轮实际 `3.14.3`），FastAPI `0.128.0`、Pydantic `2.14.4`、Uvicorn `0.55.0`、AnyIO `4.12.1`。测试固定 pytest `9.2.0`、httpx `0.28.1`。`uv.lock` 使用官方 PyPI，安装时执行 `--frozen`。

## 从干净目录启动

在本 README 所在的 `saas-orders-lab/python` 目录执行，Windows PowerShell：

```powershell
uv sync --frozen --python 3.14
uv run --frozen python -m app.cli init
uv run --frozen uvicorn app.main:from_environment --factory --host 127.0.0.1 --port 3522 --no-proxy-headers
```

第二个终端仍在同一目录：

```powershell
$localLogin = Get-Content -Raw -LiteralPath ./.state/demo-login.json | ConvertFrom-Json
$learningPassword = $localLogin.password
$loginBody = @{ username = 'buyer-a'; password = $learningPassword } | ConvertTo-Json -Compress
$login = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3522/api/v1/auth/login -ContentType application/json -Body $loginBody
$buyerToken = $login.data.accessToken
$buyerHeaders = @{ Authorization = "Bearer $buyerToken"; 'X-Tenant-Id' = 'tenant-a'; 'Idempotency-Key' = 'manual-order-001' }
$created = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3522/api/v1/orders -Headers $buyerHeaders -ContentType application/json -Body '{"items":[{"skuId":"sku-1","quantity":1}]}'
$created.data
Invoke-RestMethod -Uri http://127.0.0.1:3522/api/v1/orders -Headers $buyerHeaders
```

商品 `sku-1` 每租户初始库存 2，单价 **1990 分 CNY**。重复同一 key/载荷返回原创建响应（200）；第一次为201。响应 `data` 含 `id/tenantId/buyerId/items/totalMinor/currency/status/paymentStatus/version/createdAt`，初始状态 `pending_payment`、版本1。不能通过请求传价格、拥有者或状态。列表最多100条，当前没有生产分页契约。

登录成功200的结构为 `{data:{accessToken,tokenType:'Bearer',expiresIn:600,user:{id,username}}}`，不要求已有Bearer或租户头。只有有效密码才签发600秒token；未知账号、错误密码与停用用户都是相同401，非法字段/非JSON422，正文超限413。`GET /health` 和 `POST /api/v1/auth/login` 是精确公共方法/路径，其他已注册业务入口保留共同Bearer依赖。

`init` 首次生成 `.state/demo-login.json`，包含三个本地账号名和共享随机演示密码；数据库 `login_credentials` 每账号使用独立16字节salt，保存固定参数scrypt派生结果。可在自己终端执行 `$learningPassword` 查看本机密码，不从HTTP或服务日志取密码。重复init不覆盖密码、散列、签名键、成员和库存；已有散列但演示文件丢失会失败，需恢复原文件，不能静默重置。文件存在但内容被手改也不会改变数据库旧散列。明文演示文件仅供本机教学，不能发布；POSIX默认0600，Windows还需按工作目录ACL保护。

每个应用实例最多两个密码验证同时运行，立即拒绝多余名额，不排无限队列；全进程60秒最多5次失败，并计入在途预留，达到预算连正确密码也暂时429。响应给 `Retry-After: 60`；它是有界本机预算，不是分布式登录防护或多用户公平策略，重启、多worker会各有新预算。16KiB/5秒正文预算也不是整个连接/内存硬上限。生产仍需TLS、账户恢复、共享限流及正式身份体系。

可选Node24客户端：在同一终端设置 `$env:LEARNING_LOGIN_USERNAME='buyer-a'`、`$env:LEARNING_LOGIN_PASSWORD=$learningPassword`，执行 `node ./client.mjs`，结束后 `$env:LEARNING_LOGIN_PASSWORD=$null`。它通过fetch登录并访问订单，只打印状态和计数。文档4186和API3522不同源，不在文档网页控制台运行此客户端，也未开放任意浏览器CORS。登录最小入口可用 `uv run --frozen uvicorn lesson_login.main:create_app --factory --host 127.0.0.1 --port 3522 --no-proxy-headers` 单独学习；它不含订单路由，切换前先停止原进程。

需要走取消分支：

```powershell
$orderId = $created.data.id
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3522/api/v1/orders/$orderId/cancel" -Headers $buyerHeaders -ContentType application/json -Body '{"expectedVersion":1}'
```

取消成功归还库存；重复旧版本返回409，不重复归还。

## 受信支付与完整状态链

创建另一个订单并使用其ID。**本地CLI代表拥有数据库访问权的受信测试适配器，不是用户登录流程或公开支付回调。** 普通HTTP没有 `/paid` 入口。

```powershell
uv run --frozen python -m app.cli payment <order-id> --tenant tenant-a --event provider-event-001 --payment provider-capture-001 --amount-minor 1990
$warehouseToken = (uv run --frozen python -m app.cli token warehouse-a).Trim()
$warehouseHeaders = @{ Authorization = "Bearer $warehouseToken"; 'X-Tenant-Id' = 'tenant-a' }
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3522/api/v1/orders/<order-id>/ship" -Headers $warehouseHeaders -ContentType application/json -Body '{"expectedVersion":2}'
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3522/api/v1/orders/<order-id>/receive" -Headers $buyerHeaders -ContentType application/json -Body '{"expectedVersion":3}'
```

将 `<order-id>` 替换为本次实际ID。路径为 `pending_payment → paid → shipped → completed`；买家可从 `pending_payment → cancelled`。取消后的迟到支付保持 `cancelled`，仅将 `paymentStatus` 改成 `refund_pending` 并写退款请求 outbox；**没有实际退款执行器**。

`--event` 是通知编号，`--payment` 是同一笔实际capture的稳定编号。省略后者时使用 `fixture-payment:<order-id>`，便于本地一次付款实验。相同event/载荷返回原响应，event改绑载荷409；同payment换新event也返回该capture原处理快照，登记新通知但不再增加订单版本、审计或outbox。使用相同payment改绑tenant、order或金额409；当前币种固定CNY，没有任意币种参数。重放返回历史处理结果，GET详情才能取得当前订单状态。

本项目明确限制一订单一capture：同订单的另一真实payment返回409，**未实现多付资金落账、自动退款或补偿**。真实provider不能据此直接丢弃另一笔已扣款事实，生产适配器需持久化并处理额外退款义务。本地只有一个隐含provider/merchant，payment编号在整个fixture数据库唯一；多商户接入应使用受信provider+merchant+payment复合身份，并通过merchant映射确定租户。

## 身份、租户与权限

`init` 在 `.state/signing.key` 创建随机32字节秘密，默认POSIX权限0600；Windows应另外依工作目录ACL保护。令牌是固定算法HS256的**本地教学JWT**，先对原编码header.payload验签，再严格UTF-8解析JSON并校验issuer、audience、iat、exp与sub；正确HMAC也不能让UTF-16/32 JSON变成有效JWT。登录路由在有效密码后签发600秒token；CLI `token` 继续保留为拥有本机权限的受信测试工具。启动、登录Service与CLI读同一秘密文件；无固定默认token。没有注册/找回、OIDC/JWKS、刷新或完整会话撤销服务，不能当生产IdP。

`X-Tenant-Id` 只选择当前租户，**不证明成员资格**。每次授权查SQLite membership及用户active状态，命令在写事务中再次查。fixture：

| 用户 | 服务端成员关系 | 权限范围 |
| --- | --- | --- |
| buyer-a | tenant-a买家 | 读/建/取消/收货自己的订单 |
| buyer-b | tenant-a、tenant-b买家 | 各租户内自己的订单 |
| warehouse-a | tenant-a仓管 | 读本租户订单、为已付款订单发货 |

无/过期/伪造凭证401，缺路由权限或租户成员403，同租户他人或其他租户订单404，库存/状态/版本/幂等载荷冲突409，字段/头部不合法422。公共例外仅是GET health与POST login，文档和OpenAPI路由关闭。传输入口先限定POST/PUT/PATCH正文16KiB和5秒读取预算；这些提前拒绝可发生在业务依赖认证之前，非所有畸形流量都承诺先返回401。保留字节上限不是整个进程内存或连接时间硬上限。

## 存储与可靠性边界

同步SQLite操作放在普通 `def` 路由/依赖中，由框架线程池处理；不在 `async def` 内直接跑长阻塞SQL。每次操作短连接，foreign_keys开启，busy_timeout5秒；写操作使用 `BEGIN IMMEDIATE` 和条件更新，不共享一个跨线程Connection。

创建在同一事务内：重新授权 → 幂等查询/指纹比较 → 数据库定价 → `stock>=quantity` 条件扣减 → 订单/明细 → 审计/outbox → 保存原创建响应 → 提交。失败整体回滚；没有在事务里等待真实支付或消息网络。

这证明SQLite的单写者教学约束，**没有验证PostgreSQL行锁、Redis分布式锁、真实MQ投递或支付平台签名回调**。outbox只落库，`published_at` 保持空；不把未运行的投递器算作功能。并发测试是同时真实HTTP请求争库存和同幂等key，不是生产负载测试。

默认数据库 `.state/orders.sqlite3`。可用 `SAAS_ORDERS_DB` 和 `SAAS_ORDERS_KEY_FILE` 指定专用绝对路径，`SAAS_ORDERS_LOGIN_FILE` 可指定演示密码文件；默认密码文件在数据库同目录。不要指向个人数据库。重复init/重启保留库存和订单，不重灌fixture或恢复已撤销成员。需要全新实验时使用新的独立状态目录与秘密文件。

## 测试

```powershell
uv run --frozen python -m pytest -q
```

每个测试在临时目录创建SQLite、隔离测试秘密，在随机loopback端口启动**真实Uvicorn服务**，httpx通过TCP访问；不使用ASGITransport/TestClient。结束后等待服务器退出并关闭监听。测试覆盖令牌及非UTF-8拒绝、schema、成员撤销、RBAC/归属、定价、创建幂等、状态版本、事件/capture独立去重、跨租户/订单支付冲突、迟到支付、故障回滚、真实并发与重开持久化。测试秘密是公开测试fixture，只用于临时进程，不是CLI随机生成的运行密钥。实际执行结果由课程验收记录报告，不能把测试数量等同生产能力。

原有订单、JWT UTF-8和capture回归保留，并新增 `tests/test_login_http.py` 的真实HTTP登录测试。最新完整套件命令、通过数、耗时和演练结果以 `acceptance.json` 为准，不能把旧记录当新改动后的验证。已观察的支付CLI演练覆盖显式/默认payment去重、付款后发货收货和历史快照重放；Windows CTRL_BREAK下服务退出码3、stderr为空、端口释放的结果亦如实保留。登录新增验证另记录初始化保留、600秒token→orders以及完整最小入口/Node24客户端；未验收项目在边界字段中明确列出。

代码地图：`app/main.py`路由/Depends/错误与正文预算，`login.py`密码散列/查验及登录预算，`security.py`fixture签名验证，`schemas.py`输入模型，`service.py`订单授权用例与事务，`storage.py`DDL/连接，`cli.py`本地受信操作，`tests/test_http.py`原订单HTTP验收，`tests/test_login_http.py`登录验收，`lesson_login/main.py`第一课完整入口，`client.mjs`Node24 fetch客户端。

