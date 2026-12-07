---
title: "Python任务服务项目"
description: "运行独立 FastAPI 任务服务，用 SQLite 实测归属、幂等、旧版本冲突、持久化和事务回滚。"
track: fullstack
stage: "11-项目实战"
order: 13
date: 2026-12-07
sources:
  - "https://fastapi.tiangolo.com/tutorial/"
  - "https://docs.python.org/3/library/sqlite3.html"
  - "https://docs.pytest.org/en/stable/how-to/fixtures.html"
---

# Python任务服务项目

<MechanismDiagram id="fullstack-project-request-layers" title="任务项目：HTTP适配、业务规则与事务仓储" />

**读图：** 请求沿左侧经过可信主体和输入校验，再由服务执行业务、仓储管理相关写入。数据库提交后才按契约返回；边界、归属和版本错误进入右侧拒绝出口。虚线从组合入口表示依赖组装，不表示请求调用。图只表达共同职责，原生 Node、Nest 与 FastAPI 的调度和生命周期并不相同，SQLite 与 PostgreSQL 的连接、并发和关闭方式也必须分别验证。

<MechanismDiagram id="fullstack-idempotency-record" title="幂等：操作身份与业务结果一起提交" />

**读图：** 服务端把主体、操作类型、幂等键和规范化参数指纹关联起来。新键在事务内创建业务记录并保存可重放结果；同键同参数返回已有结果，同键不同参数拒绝冲突。并发请求要由唯一约束和事务决定胜者，内存 Map 或请求前的一次查找不足以保证多实例正确性。提交后断线时，客户端沿用原键恢复。

## 项目目标与前置

这个独立项目把[Python服务路线](../04-后端服务开发/12-Python服务/index.md)落实为可启动的 WorkspaceHub 任务 API。先掌握 Python 容器、函数、Pydantic、HTTP 与依赖，再完成[数据库阶段](../05-数据库与数据建模/index.md)的 SQL、约束和事务基础。源码位于仓库 `examples/fullstack-python-lab`，无需 Node.js、PostgreSQL 或 Docker。

同一任务场景可以帮助比较 Node、Nest 与 FastAPI 如何组织边界，接口范围需要分别核对。这里实现任务列表、创建、状态更新、两主体归属、幂等请求、版本冲突与文件持久化；没有 jobs、search、导出、文件上传、正式登录或前端。因此它不能直接替换原 Vue 纵向项目的全部后端接口，后台队列课程也不算本项目已交付能力。

## 依赖、配置与启动

Python 要求 3.12 至 3.14，直接与传递依赖由 `pyproject.toml`、`uv.lock` 固定。Windows PowerShell 从仓库根目录执行以下完整流程，uv 安装只影响本项目 `.venv`：

```powershell
Set-Location examples/fullstack-python-lab
uv sync --locked --python 3.12 --link-mode copy
$env:DEMO_TOKEN_ALICE = 'local-alice-teaching-token'
$env:DEMO_TOKEN_BOB = 'local-bob-teaching-token'
$env:PORT = '3202'
uv run --locked python -m task_service
```

预期启动到 `127.0.0.1:3202`。两个 Token 必须非空且不同，缺失配置会明确退出；它们只将请求映射为 alice 与 bob，没有签发、过期或撤销流程。项目不自动读取 `.env`。Linux 使用 export 设置相同变量，其余 uv 命令一致，完整命令与接口细节见示例 README。

默认 SQLite 文件位于示例自己的 `.data/tasks.sqlite3`，重启会保留。DATABASE_PATH 可指向新的独立教学文件，相对值从示例目录解析；不要指向已有业务数据库。连接每操作打开和关闭，所以不使用每连接独立的内存数据库。初始化教学表不等于实现了生产迁移账本。

## 创建、重放与更新

在另一 PowerShell 终端执行，健康接口不需要身份，任务接口需要授权头：

```powershell
Invoke-RestMethod http://127.0.0.1:3202/api/health/ready
$headers = @{ Authorization = 'Bearer local-alice-teaching-token'; 'Idempotency-Key' = 'python-project-1' }
$task = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3202/api/tasks -Headers $headers -ContentType application/json -Body '{"title":"  Learn FastAPI  ","body":"keep spaces  "}'
$task.task
$patch = @{ status = 'done'; version = $task.task.version } | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "http://127.0.0.1:3202/api/tasks/$($task.task.id)" -Headers $headers -ContentType application/json -Body $patch
```

新建返回 201 与 `{task}`，标题变成 Learn FastAPI，正文空白保留，version 为 1；修改成功返回 version 2。同键同规范化创建内容返回 200 与首次响应快照，不同内容复用键返回 409，旧版本更新也返回 409。读取列表用 GET `/api/tasks`，只显示当前主体最近插入的 200 项；Bob 修改 Alice 任务得到 404，无 Token 得到 401，结构与字段错误采用 422。

## 一致性落在什么位置

同步 def 路由在线程池执行，每次仓储操作在自己的线程内管理一个连接。创建用 `BEGIN IMMEDIATE` 包住任务和幂等记录写入，保证最后一步失败不会留下孤立任务。更新把 owner 与 version 同时写进条件；归属不是页面筛选，版本也不是先检查后无条件覆盖。SQLite 串行写事务便于观察结果，不代表 PostgreSQL 行锁或生产并发性能已经通过。

停止服务再启动，查询同一数据库并重放原键，应仍只有一条任务。幂等响应是创建快照，最新状态从列表读取。正文校验、归属和数据库约束承担不同责任；合法请求不保证有权限，事务也不会自动替你带上 owner 条件。

## 测试、失败实验与验收

```powershell
uv run --locked pytest -q
uv run --locked python -m compileall -q task_service
```

现有 45 条测试全部使用独立临时文件，包含真实 ASGI、校验、两主体、重放、旧版本、超大整数、并发竞争、重连和回滚。回滚实验用 SQLite 触发器在幂等写入时真实失败，随后断言任务和请求记录均未留下，不是内存仓储模拟成功。2026-12-07 在 Python 3.12.13 与 3.14.3 各实跑 45 条通过，额外完成临时端口 TCP 进程与重启检查。

最终验收分别记录解释器、监听地址、实际数据库路径、HTTP 状态与冲突后的内容。正常关闭用 Ctrl+C，Uvicorn 有十秒等待上限；容器持久卷、备份恢复、生产代理、系统信号与高负载仍需独立演练。测试通过只能证明已执行范围，不能补齐未实现的队列与账户功能。

## 官方参考

[FastAPI 教程](https://fastapi.tiangolo.com/tutorial/) 说明 HTTP 与依赖；[sqlite3](https://docs.python.org/3/library/sqlite3.html) 说明事务与线程约束；[pytest fixture](https://docs.pytest.org/en/stable/how-to/fixtures.html) 说明隔离测试。

[返回项目实战](./index.md) · [返回Python路线](../04-后端服务开发/12-Python服务/index.md)
