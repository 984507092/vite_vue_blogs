# NestJS 个人知识库 API

新增企业专题实验位于 `labs/`，每个目录有独立清单、锁文件与 README，不改变主知识库依赖：`labs/prisma` 验证 Prisma7真实迁移、受权查询及事务回滚；`labs/realtime` 验证真实 Socket.IO Gateway 与进程内 Schedule 清理；`labs/object-storage` 默认只验证本地短期URL签名，不调用云端。分别进入目录运行 `npm ci` 和对应 README 命令，主目录 `npm test` 的11项不包含这些独立实验。

Node 24 LTS、Nest 12.6.3、TypeScript 5.9.3、SQLite（Node 内置 `node:sqlite`）。独立 npm 项目，与博客主站依赖隔离。Node 24 的小版本间 SQLite 稳定性标记可能变化，遇到 ExperimentalWarning 先核对官方当前文档；本例在 Node 24.18.0 验证。

```powershell
cd examples/nest-knowledge-api
npm ci
Copy-Item .env.example .env
node --input-type=module -e "import {randomBytes} from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"
```

将生成的随机值填入 `.env` 的 `JWT_SECRET`，保留其他项。不要把该文件提交到 Git。然后：

```powershell
npm test
npm run build
npm start
```

默认 `http://127.0.0.1:3200/api/health`，交互文档 `/docs`，JSON 规格 `/docs-json`。`dev` 是编译再启动，修改源码后重新执行；没有伪装成实时编译。解压下载包时进入含 `package.json` 的目录。

```powershell
$base = 'http://127.0.0.1:3200/api'
$credentials = @{ email = 'reader@example.com'; password = 'LearnNest2026!safe' } | ConvertTo-Json
$auth = Invoke-RestMethod "$base/auth/register" -Method Post -ContentType 'application/json' -Body $credentials
$headers = @{ Authorization = "Bearer $($auth.data.accessToken)" }
$json = @{ title = '知识库第一课'; body = '模块、服务与控制器'; tags = @('nest') } | ConvertTo-Json
$article = Invoke-RestMethod "$base/articles" -Method Post -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($json))
Invoke-RestMethod "$base/articles?q=知识&page=1&limit=10" -Headers $headers
Invoke-RestMethod "$base/articles/$($article.data.id)" -Headers $headers
```

认证：`POST /api/auth/register` 返回 201；`POST /api/auth/login` 返回 200。文章：`GET/POST /api/articles`、`GET/PATCH/DELETE /api/articles/:id`，都要求 Bearer token。删除返回 204，无正文。其他成功响应 `{data,requestId}`；分页的 data 是 `{items,total,page,limit}`，失败为 `{error:{statusCode,message,requestId}}`。

密码使用随机 salt 加异步 scrypt；JWT 使用 HS256、1 小时过期；SQL 每次读写都同时限定 `id` 与当前 token 的 `sub`。另一用户访问同一文章返回 404。列表只能看到自己的文章，客户端不能传 ownerId。

`DatabaseService` 启动执行版本 1 的迁移，SQLite 文件真实持久化。文章写入与 audit_events 在同一同步事务中。`npm test` 编译严格 TypeScript，然后串行运行 11 个 node:test，用真实 HTTP 与临时数据库覆盖登录、CRUD、越权、输入限制、搜索分页、重启、审计失败回滚、Swagger、Nest TestingModule 和环境校验。

教学边界：同步 SQLite 会占用事件循环，适合小规模学习。无刷新 token、撤销列表、邮件验证、分布式限流或生产队列；公开服务前需 TLS、登录/注册限流、监控、备份和密钥轮换设计。不得把本例的一小时 JWT 解释为完整账号安全系统。队列课的进程内示例明确不保证重启后任务存在。
