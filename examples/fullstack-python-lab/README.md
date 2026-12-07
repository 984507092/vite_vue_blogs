# WorkspaceHub：Python 任务服务

这是独立的 FastAPI + Pydantic 2 + SQLite 教学项目，供全栈学习库的 Python 路线使用。它展示真实 HTTP 请求、严格输入校验、资源归属、事务内幂等创建、旧版本更新冲突、临时数据库测试与重启持久化。

服务只提供任务与健康检查。没有注册登录、密码、Token 签发/过期/吊销、jobs、search、导出、文件、可靠队列、模型、前端或生产高可用。它与 Node/Nest 项目使用同一任务场景，**不能直接替换原 Vue 纵向项目需要的全部接口**。SQLite 实验没有验证 PostgreSQL 锁或多节点吞吐。

## 环境与安装

需要 Python 3.12–3.14 和 [uv](https://docs.astral.sh/uv/getting-started/installation/)。`pyproject.toml` 固定直接依赖，`uv.lock` 固定传递依赖与校验信息。所有安装在项目 `.venv` 内；不需要全局 pip，不需要 Node、PostgreSQL 或 Docker。

Windows PowerShell，从仓库根目录执行：

```powershell
Set-Location examples/fullstack-python-lab
py -0p
uv sync --locked --python 3.12 --link-mode copy
uv run --locked python -c "import sys; print(sys.version); print(sys.executable)"
uv run --locked pytest -q
```

Linux/macOS：

```bash
cd examples/fullstack-python-lab
uv sync --locked --python 3.12
uv run --locked python -c 'import sys; print(sys.version); print(sys.executable)'
uv run --locked pytest -q
```

`uv sync` 可使用已安装或 uv 管理的解释器，`--locked` 不允许静默改变锁。锁定组合为 FastAPI 0.128.0、Pydantic 2.14.4、Uvicorn 0.55.0、AnyIO 4.12.1、pytest 9.2.0、HTTPX 0.28.1；Starlette 0.50.0 随锁固定。这是实测兼容组合，不声称各包都是最新版。FastAPI/Starlette 较新的 TestClient 已引入 HTTPX 迁移，这里避免把未验收升级混入课程。

## 启动

两个 Token 只是教学身份映射，必须非空、不同、ASCII 且无空白。缺失或格式错误会在监听前明确失败；配置没有自动读取 `.env`。下面是隔离本地实验值，正式部署应接入正式身份系统。

```powershell
$env:DEMO_TOKEN_ALICE = 'local-alice-teaching-token'
$env:DEMO_TOKEN_BOB = 'local-bob-teaching-token'
$env:PORT = '3202'
uv run --locked python -m task_service
```

Linux/macOS 对应：

```bash
export DEMO_TOKEN_ALICE='local-alice-teaching-token'
export DEMO_TOKEN_BOB='local-bob-teaching-token'
export PORT=3202
uv run --locked python -m task_service
```

默认仅监听 `127.0.0.1:3202`，PORT 可设置为 1–65535。默认文件是此示例目录中的 `.data/tasks.sqlite3`，启动时创建目录与教学表，重启保留内容。可设置 `DATABASE_PATH` 为**新的独立教学文件**；相对路径相对于此示例解析。不要指向已有业务数据库，不要使用 `:memory:`：本服务每操作独立连接，内存库会随连接分离。初始化不是生产迁移账本，结构升级需要另设计迁移与备份。

在另一终端访问：

```powershell
Invoke-RestMethod http://127.0.0.1:3202/api/health/live
Invoke-RestMethod http://127.0.0.1:3202/api/health/ready
```

预期分别为 `{status:live}`、`{status:ready}`。`http://127.0.0.1:3202/docs` 是开发交互文档，`/openapi.json` 提供契约。启动的终端按 Ctrl+C 正常关闭；Uvicorn 最多等待十秒处理在途请求。没有需要关闭的共享数据库连接池，强制终止与平台信号行为仍应单独演练。

## 一次完整请求

PowerShell 默认将错误 HTTP 状态抛为异常，观察 409/422 时可使用 PowerShell 7 的 `-SkipHttpErrorCheck` 或查看异常中的响应；不要把异常当成服务没有响应。

```powershell
$alice = @{ Authorization = 'Bearer local-alice-teaching-token' }
$createHeaders = @{ Authorization = 'Bearer local-alice-teaching-token'; 'Idempotency-Key' = 'read-python-1' }
$created = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3202/api/tasks -Headers $createHeaders -ContentType application/json -Body '{"title":"  Read Python docs  ","body":"  keep these spaces  "}'
$created.task
Invoke-RestMethod http://127.0.0.1:3202/api/tasks -Headers $alice
$patchBody = @{ status = 'done'; version = $created.task.version } | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "http://127.0.0.1:3202/api/tasks/$($created.task.id)" -Headers $alice -ContentType application/json -Body $patchBody
```

新建响应 HTTP 201，title 为 `Read Python docs`，body 保留空白，owner 为 alice，status 为 todo，version 为 1。更新返回 version 2。用同键和原创建内容重放得到 HTTP 200 与**首次创建快照**；最新状态通过 GET 列表读取。同键改标题得到 409。将 Authorization 换成 Bob 的 Token，列表为空，更新 Alice 的任务得到 404。

## 固定契约

除健康接口外都需要 `Authorization: Bearer <教学 Token>`。

| 方法与路径 | 输入和行为 |
| --- | --- |
| `GET /api/health/live` | 无身份；进程可回答返回 200 |
| `GET /api/health/ready` | 无身份；任务表与幂等表可查询返回 200，存储错误为 503 |
| `GET /api/tasks` | `{tasks:[...]}`；只返回当前 owner 最近插入的 200 项，无分页 |
| `POST /api/tasks` | `{title,body?,status?}` 与 Idempotency-Key；201 新建，200 重放，409 异内容复用键 |
| `PATCH /api/tasks/{id}` | 严格只收 `{status,version}`；`{task:...}`，旧版本 409，无权或不存在 404 |

任务字段固定为 `id, owner, title, body, status, version`。标题 trim 后 1–120 个 Unicode 码点；正文默认空，最多 10000 码点，保留首尾空白；status 只允许 todo/done，创建时默认 todo。版本是 1 至 9007199254740991 的原生整数，拒绝 bool、字符串与更大数。创建、更新都拒绝多余字段；客户端不能提供 owner。

Idempotency-Key 是 1–128 个 ASCII 字符，允许字母、数字、点、下划线、冒号、连字符。作用域是 `(owner,key)`。指纹在验证、标题 trim、默认值补全后，以键排序 JSON 的 UTF-8 字节做 SHA-256；body 原文参与比较。省略 body/status 与显式默认等价。请求键没有清理期与配额，仅用于有限教学数据。

格式与验证错误采用 FastAPI 的 422，和 Nest 示例的 400 有区别；未知或缺少 Token 为 401，带 `WWW-Authenticate: Bearer`。错误体使用 `{detail:...}`，不承诺原 Node 示例的 requestId 格式。当前没有网络请求体字节限制、限流、CORS、HTTPS 和生产审计。

## 连接、事务与并发

路由使用 `def`，FastAPI 在线程池执行。每个仓储操作在同一同步调用内打开、使用、提交或回滚、关闭自己的 sqlite3 连接；不跨线程复用连接，不关闭默认线程检查。启动初始化也显式放进工作线程。

创建使用 `BEGIN IMMEDIATE`，在同一事务内读取幂等记录、写任务、写请求指纹与首响应快照；最后一步失败会回滚任务。更新把 id、owner 与 version 放进条件，成功才加一。SQLite 在这里以数据库级写事务串行化竞争，锁等待最多五秒，存储错误响应 503；这不是 PostgreSQL 行锁或 `SKIP LOCKED` 队列实验。当前只有单进程本地教学范围。

## 测试与验收证据

```powershell
uv run --locked pytest -q
uv run --locked python -m compileall -q task_service
```

现有套件 45 个用例，每个使用 pytest 临时目录；不会读取默认 `.data`，不会接触用户已有数据库。测试覆盖真实 ASGI 请求、输入校验、两个主体、缺少身份、幂等规范化/冲突/首快照、旧版本与超大版本、并发同键、并发旧版本、重连持久化、readiness 失败，以及数据库触发器造成的真实中途失败与事务回滚。依赖替换用例只替换身份提供方，保留真实仓储并在 finally 清理替换。

2026-12-07 实跑：Python 3.12.13 为 `45 passed`，独立 `.venv314` 中 Python 3.14.3 为 `45 passed`。额外以临时端口和临时 SQLite 文件启动真实 TCP 子进程，检查健康、授权、创建、重放、冲突、归属、版本与进程重启持久化。TestClient 测试本身不证明真实 TCP、生产代理、容器、操作系统优雅关闭或负载能力。

可在另一个项目内环境复测 3.14，原 3.12 环境保留：

```powershell
$env:UV_PROJECT_ENVIRONMENT = '.venv314'
uv sync --locked --python 3.14 --link-mode copy
uv run --locked pytest -q
Remove-Item Env:\UV_PROJECT_ENVIRONMENT
```

`.venv`、`.venv314`、`.data`、pytest 缓存和本地 `.env` 均已在局部 `.gitignore` 排除。打包源码时也应排除这些运行产物，保留 pyproject、锁文件、应用源码、测试和 README。
