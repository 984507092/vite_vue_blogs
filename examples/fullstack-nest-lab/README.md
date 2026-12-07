# WorkspaceHub：NestJS 任务服务实验

这是独立的 Node 24 + NestJS 11 + TypeScript 示例。任务和创建请求的幂等快照保存在本地 SQLite 文件，使用 Node 内置 `node:sqlite`，没有额外原生数据库依赖。它与其他后端分支比较同一组业务不变量。

只有任务列表、创建、状态更新和健康检查；没有搜索、jobs、导出、文件上传或正式账户系统。不能把它直接当成已有 Vue 项目的完整替换后端。

## 安装与启动

在本目录执行，依赖版本由独立 `package-lock.json` 固定。已验证的运行环境为 Node v24.18.0、Nest 11.2.12、TypeScript 5.9.3。

```powershell
node --version
npm ci
$env:DEMO_TOKEN_ALICE = 'local-alice-teaching-token'
$env:DEMO_TOKEN_BOB = 'local-bob-teaching-token'
npm run build
npm start
```

默认监听 `127.0.0.1:3201`，API 前缀 `/api`。正常输出包含 `WorkspaceHub teaching API`。缺少任意教学 Token、包含空白或两个值相同，都会在监听之前明确失败。不要把教学 Token 用于公共部署或正式身份系统。

可选：复制 `.env.example` 为 `.env`，在本地把两个占位值改成不同字符串；`npm start` 使用 Node 的 `--env-file-if-exists=.env`。进程环境变量优先于文件。`.env` 已忽略，不要提交实际凭证。

| 配置 | 默认值与规则 |
| --- | --- |
| `DEMO_TOKEN_ALICE` | 必填，非空且不包含空白；映射为 alice |
| `DEMO_TOKEN_BOB` | 必填，与 alice 不同；映射为 bob |
| `PORT` | 3201，整数 1..65535 |
| `DATABASE_FILE` | `.data/workspacehub.sqlite`，相对于启动目录解析 |

`npm run dev` 是先构建再启动，未配置自动监听源码变化。修改代码后重新构建。停止使用正常 Ctrl+C；入口启用关闭钩子，仓储在应用关闭时关闭 SQLite。

## 可执行请求

在第二个 PowerShell 终端中，令这里的教学值与启动终端一致：

```powershell
$base = 'http://127.0.0.1:3201/api'
$alice = 'local-alice-teaching-token'
$bob = 'local-bob-teaching-token'
Invoke-RestMethod "$base/health/live"
Invoke-RestMethod "$base/health/ready"
$headers = @{ Authorization = "Bearer $alice"; 'Idempotency-Key' = 'lesson-create-1' }
$payload = '{"title":"  Read Nest  ","body":"  preserve spaces  "}'
$first = Invoke-WebRequest -Method Post -Uri "$base/tasks" -Headers $headers -ContentType 'application/json' -Body $payload
$first.StatusCode
$task = ($first.Content | ConvertFrom-Json).task
$task
$replay = Invoke-WebRequest -Method Post -Uri "$base/tasks" -Headers $headers -ContentType 'application/json' -Body $payload
$replay.StatusCode
Invoke-RestMethod "$base/tasks" -Headers @{ Authorization = "Bearer $alice" }
$patch = @{ status = 'done'; version = $task.version } | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "$base/tasks/$($task.id)" -Headers @{ Authorization = "Bearer $alice" } -ContentType 'application/json' -Body $patch
```

首次创建 201，原样重试 200；任务标题为 `Read Nest`，正文保留空格，首次 version 为 1，更新后为 2。同键换标题返回 409；重复旧版本 PATCH 返回 409；用 bob 修改 alice 的 id 返回 404。PowerShell 对 4xx 会抛出 HTTP 错误，可用 `Invoke-WebRequest -SkipHttpErrorCheck` 查看错误体。

停止并重新启动相同 `DATABASE_FILE` 的服务，再次 GET 仍能看到任务。重放创建键返回第一次创建时的快照，version 仍为 1；GET 返回当前 version 2。这是两个不同操作的结果。

## HTTP 契约

| 方法和路径 | 输入 | 成功 |
| --- | --- | --- |
| GET `/api/health/live` | 无身份要求 | 200 `{ "status": "ok" }` |
| GET `/api/health/ready` | 无身份要求，实际执行 `SELECT 1` | 200 `{ "status": "ready" }`；不可用为 503 |
| GET `/api/tasks` | Bearer 教学 Token | 200 `{tasks}`，当前 owner 最新创建的至多 200 条 |
| POST `/api/tasks` | Bearer、`Idempotency-Key`、JSON | 201 `{task}`；重放为 200 |
| PATCH `/api/tasks/:id` | Bearer、`{status,version}` | 200 `{task}` |

任务字段固定为 `{id,owner,title,body,status,version}`。id 为 UUID。列表按 SQLite `rowid DESC` 排序，更新不会改变创建顺序；本例没有游标分页。

- POST `title` 必填，字符串，trim 后 1..120 字符；`body` 为字符串，省略时空串，最多 10000 字符，保留原文空白；`status` 省略为 todo，只允许 todo/done。
- PATCH 严格只接受必填 status、version；version 为正安全整数，字符串 `"1"` 不会被隐式转换。
- `Idempotency-Key` 必填，1..128 个 ASCII 字母、数字、点、下划线、冒号或连字符；不同 owner 可使用相同字符串。
- 缺身份或未知 Token 为 401；不存在与越权任务统一 404；旧版本与幂等键内容冲突 409；未知字段、非法字段、显式 null 或非法 JSON 为 400。
- 错误体为 `{error:{status,message}}`，校验消息可能是数组；未知内部异常不公开 SQL、堆栈和数据库路径。

## 存储与事务

`src/tasks.repository.ts` 在文件上建立 tasks 与 request_keys 表、owner 索引，启用 WAL、外键和 5 秒 busy timeout。创建使用 `BEGIN IMMEDIATE`，在同一事务内读 owner/key、插任务、保存输入指纹与响应快照，再 COMMIT。任一步失败 ROLLBACK。

指纹是校验规范化后 `{body,status,title}` 的稳定 JSON 的 SHA-256。title trim、缺省值补齐后参与指纹；body 不 trim。相同 owner/key 与指纹返回原快照，不同指纹为 409。更新在事务内查 owner 和版本，UPDATE 再包含 id/owner/version 条件并检查影响行数，保证旧版本不会覆盖新状态。

默认用户数据位于 `.data/`，目录、`.env`、构建产物和 SQLite 附属文件均已忽略。测试仅操作操作系统临时目录，不读取默认 `.data`，也不连接任何用户业务数据库。此处只有建表初始化，没有生产迁移版本管理、备份工具或请求键过期清理策略。

## 测试与实际覆盖

```powershell
npm test
```

命令先进行 TypeScript 构建，再运行 Node 内置测试运行器。原始套件 15 项全部使用真实 Nest 应用、随机回环端口和 fetch，SQLite 数据库为每项独立临时文件，最终先 `app.close()` 再清理自己创建的临时目录。

覆盖身份缺失与格式、DTO 类型/null/长度/未知字段、正文空格、键约束、规范化重放与内容冲突、owner 隔离、200 条列表上限、旧版本、两个同时请求的唯一胜者、应用关闭重开后的持久化。事务故障测试用独立 SQLite 连接安装临时触发器，故意使写 request_keys 失败，断言任务与键共同回滚，移除触发器后同键可成功重试。

实现先用空 Nest 模块观察到 14 项红测，再落实业务；列表上限另先观察到 `205 !== 200`，再修正 SQL。最终运行结果为 `tests 15 / pass 15 / fail 0`。测试的临时教学 Token 与 `.env` 无关。

## 边界

SQLite 是本地文件数据库，DatabaseSync 会占用 Node 主线程，单进程中的同时 HTTP 请求不能证明 PostgreSQL 的锁等待与隔离语义。迁移 PostgreSQL 必须另测唯一键竞争、事务隔离、连接池、回滚和重试，不可直接沿用本例验收结论。当前也未验证多进程压力与生产恢复能力。

身份只是两个配置值的教学映射，没有密码、会话过期、撤销、RBAC、限流、公共网络 TLS 或多租户账户。幂等记录没有保留期限和配额。没有 jobs/search 等接口，不能宣称与完整全栈 Vue 客户端直接兼容。

相关课程位于 `docs/view/learning/fullstack/04-后端服务开发/11-NestJS服务/`，项目指南为 `11-项目实战/12-NestJS任务服务项目.md`。
