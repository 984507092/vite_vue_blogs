---
title: "项目：NestJS 任务服务"
description: "运行具有真实 SQLite 持久化、身份隔离、幂等创建与版本条件更新的 NestJS 服务。"
track: fullstack
stage: "11-项目实战"
order: 12
date: 2026-12-07
sources:
  - https://docs.nestjs.com/first-steps
  - https://docs.nestjs.com/application/validation
  - https://nodejs.org/docs/latest-v24.x/api/sqlite.html
  - https://www.sqlite.org/lang_transaction.html
---

# 项目：NestJS 任务服务

<MechanismDiagram id="fullstack-project-request-layers" title="任务项目：HTTP适配、业务规则与事务仓储" />

**读图：** 请求沿左侧经过可信主体和输入校验，再由服务执行业务、仓储管理相关写入。数据库提交后才按契约返回；边界、归属和版本错误进入右侧拒绝出口。虚线从组合入口表示依赖组装，不表示请求调用。图只表达共同职责，原生 Node、Nest 与 FastAPI 的调度和生命周期并不相同，SQLite 与 PostgreSQL 的连接、并发和关闭方式也必须分别验证。

<MechanismDiagram id="fullstack-idempotency-record" title="幂等：操作身份与业务结果一起提交" />

**读图：** 服务端把主体、操作类型、幂等键和规范化参数指纹关联起来。新键在事务内创建业务记录并保存可重放结果；同键同参数返回已有结果，同键不同参数拒绝冲突。并发请求要由唯一约束和事务决定胜者，内存 Map 或请求前的一次查找不足以保证多实例正确性。提交后断线时，客户端沿用原键恢复。

本项目把 WorkspaceHub 的最小任务子集实现为 NestJS 服务。前置是完成 [NestJS 十课](../04-后端服务开发/11-NestJS服务/index.md)，理解 HTTP、SQL 与运行时校验。源码在仓库 `examples/fullstack-nest-lab`，具有独立 npm 依赖与锁文件，不需要先构建文档站。

## 安装、配置与启动

使用 Node 24 及以上版本。已在 Node v24.18.0、Nest 11.2.12、TypeScript 5.9.3 验证。进入仓库后执行：

~~~powershell
cd examples/fullstack-nest-lab
npm ci
$env:DEMO_TOKEN_ALICE = 'local-alice-teaching-token'
$env:DEMO_TOKEN_BOB = 'local-bob-teaching-token'
npm run build
npm start
~~~

默认监听 `127.0.0.1:3201`，API 前缀 `/api`。两个教学值必须非空、不含空白且不同，缺失时会在监听前明确失败。也可复制 `.env.example` 为 `.env`，替换两个占位值；启动命令自动读取该文件，既有环境变量优先。它们只是身份映射，不是正式账户或真实凭证。

默认数据库为相对示例目录的 `.data/workspacehub.sqlite`，首次启动自动创建目录与表。`DATABASE_FILE` 可指定独立教学文件，`PORT` 可指定有效端口。`.data`、SQLite 附属文件和 `.env` 均被忽略，实验不要指向用户业务数据。

## 从创建到版本冲突

在第二个终端设置相同教学值，完整执行以下请求。健康探针不要求身份，业务接口要求 Bearer。

~~~powershell
$base = 'http://127.0.0.1:3201/api'
$alice = 'local-alice-teaching-token'
$bob = 'local-bob-teaching-token'
Invoke-RestMethod "$base/health/live"
Invoke-RestMethod "$base/health/ready"
$headers = @{ Authorization = "Bearer $alice"; 'Idempotency-Key' = 'nest-project-1' }
$payload = '{"title":"  Read Nest  ","body":"  keep spaces  "}'
$first = Invoke-WebRequest -Method Post -Uri "$base/tasks" -Headers $headers -ContentType 'application/json' -Body $payload
$task = ($first.Content | ConvertFrom-Json).task
$first.StatusCode
$task
$retry = Invoke-WebRequest -Method Post -Uri "$base/tasks" -Headers $headers -ContentType 'application/json' -Body $payload
$retry.StatusCode
$update = @{ status = 'done'; version = $task.version } | ConvertTo-Json
Invoke-RestMethod -Method Patch -Uri "$base/tasks/$($task.id)" -Headers @{ Authorization = "Bearer $alice" } -ContentType 'application/json' -Body $update
Invoke-RestMethod "$base/tasks" -Headers @{ Authorization = "Bearer $alice" }
~~~

首次创建预期 201、重放 200，返回 `{task}`。title 去首尾空白、body 保留空格、status 默认 todo、version 初始一。更新后 version 为二；再次提交旧 version 得到 409。用 bob 修改同一 id 得到 404；用相同键换标题得到 409。查看 4xx 可使用 PowerShell 的 `-SkipHttpErrorCheck`。

| 路径 | 契约 |
| --- | --- |
| GET `/api/tasks` | `{tasks}`，当前 owner 最新创建至多 200 条，更新不改变排序 |
| POST `/api/tasks` | title 必填 trim 后 1..120；body 默认空且不超过 10000 字符；status 为 todo/done |
| PATCH `/api/tasks/:id` | 仅必填 status 与正整数 version；不允许修改 owner、title |
| GET `/api/health/live` | 存活 200 |
| GET `/api/health/ready` | 执行真实 `SELECT 1`；就绪 200，失败 503 |

任务字段为 `{id,owner,title,body,status,version}`。创建键为一到一百二十八个允许的 ASCII 字符，限定字母、数字、点、下划线、冒号与连字符。未知字段、显式 null、错误类型等为 400；无身份为 401；不可见资源为 404。Python 分支模型校验采用 422，这项框架差异有意保留。

## 对照源码理解事务

`src/app.ts` 统一安装 Pipe 与 Filter；`src/tasks.module.ts` 组合模块、控制器与服务；`src/auth.ts` 只从配置建立 actor；`src/tasks.dto.ts` 描述合法输入；`src/tasks.repository.ts` 持有真实 SQLite 连接和 SQL；`src/config.ts` 验证启动配置。

创建在同一 `BEGIN IMMEDIATE` 事务内保存任务、规范化输入指纹与响应快照，按 owner/key 唯一约束隔离重放。更新在事务内查询归属与版本，UPDATE 再带条件并检查影响行数。创建快照不会随后续 PATCH 改变，所以重放仍返回第一次 version，GET 才是当前状态。

## 自动验收与持久化

运行 `npm test`，命令先构建，再通过随机端口对真实 Nest 应用执行 HTTP 测试。原始十五项全部通过，覆盖校验、归属、幂等、旧版本、列表上限、同时请求、关闭重开和原子回滚。故障测试在临时 SQLite 中注入触发器，让第二次写失败，确认任务与请求键都没有残留。

手动正常停止服务，再以同一数据库路径启动，GET 仍应读到任务。测试使用每项独立的系统临时目录，先关闭应用再清理，不操作默认 `.data`。若端口占用，确认当前监听者并为实验换端口；不要把其他服务的返回当成本项目通过。

## 项目边界

SQLite 是本地数据库，同步调用会占用 Node 主线程。单进程并发实验不证明 PostgreSQL 的锁等待和隔离级别；换库需另外验证事务、唯一竞争、连接池与重试。此处没有迁移版本管理、备份恢复或幂等键清理工具。

本项目没有正式登录、搜索、jobs、导出和文件接口，因此只是共同任务子集，不能直接替换完整 Vue 客户端的所有后端能力。后续扩展应先补契约和验收，再增加工作项与外部副作用；不要因为存在 Nest Module 就把计划中的功能计入交付。

## 官方参考

[Nest 工程入口](https://docs.nestjs.com/first-steps)、[校验](https://docs.nestjs.com/application/validation)、[Node SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html) 与[事务](https://www.sqlite.org/lang_transaction.html) 对应本项目实际机制。

[返回 NestJS 课程](../04-后端服务开发/11-NestJS服务/index.md) · [返回项目实战](./index.md)
