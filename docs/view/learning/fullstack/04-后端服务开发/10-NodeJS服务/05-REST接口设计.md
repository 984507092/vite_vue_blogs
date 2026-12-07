---
title: "REST接口设计"
description: "用资源、方法、状态码和稳定错误契约组织接口，处理创建、异步操作与兼容演进。"
track: fullstack
stage: "04-后端服务开发"
order: 5
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods"
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status"
  - "https://www.rfc-editor.org/rfc/rfc9457.html"
---

# REST接口设计

<MechanismDiagram id="fullstack-api-error-boundary" title="API客户端：分清传输、状态、解析与业务失败" />

**读图：** 请求首先可能因网络或取消而没有可用响应；得到 Response 后仍要判断 HTTP 状态，再按契约解析并验证结构。只有通过这些边界的数据才能变为页面的成功状态。迟到响应需要与当前请求身份或版本比较，避免旧结果覆盖新选择。服务端错误详情应受控，页面保留输入、结束 loading 并提供合适恢复，不能把所有失败转成空列表。

## 目标与前置

REST 是围绕资源、统一接口等约束组织分布式应用的架构风格。日常所说的 REST API 常指按资源组织的 HTTP 接口，但路径里使用名词并不自动满足所有 REST 约束。掌握 HTTP、校验和服务分层后，本篇为 WorkspaceHub 定义任务接口，并给出可用 HTTP 客户端执行的契约验收。

## 先确定资源与生命周期

资源是可以被标识和操作的业务对象，例如任务、项目与导出作业。用 /tasks/t1 定位任务，比把所有行为塞进 /doAction 更便于利用 HTTP 语义。任务能否归档、谁能修改、删除是软删除还是实际移除，应先作为业务规则明确，再选方法和字段。

| 请求 | 预期语义 | 常见成功响应 |
| --- | --- | --- |
| GET /projects/p1/tasks | 读取有界列表 | 200 与分页对象 |
| POST /projects/p1/tasks | 创建任务 | 201、Location 与任务 |
| GET /tasks/t1 | 读取单项 | 200 与任务 |
| PATCH /tasks/t1 | 修改允许字段 | 200 与新任务 |
| DELETE /tasks/t1 | 删除或归档 | 204，无正文 |

PUT 通常表达替换目标表示，PATCH 表达局部变更，应说明缺失字段与 null 的差别。安全方法不应产生用户预期之外的业务写入；幂等强调重复请求的预期效果相同，并不要求每次状态码完全一致。例如删除后再次请求可以返回 404，但不会因此创建新的删除效果。

## 用客户端执行契约验收

以下 PowerShell 示例假定你已启动符合上述契约的服务；先把地址和 p1 改成自己的可写测试项目。这是验收命令，不是本文内置了完整 API，运行前要确认数据可丢弃。

~~~powershell
$api = 'http://127.0.0.1:3000'
$payload = @{ title = 'Read REST' } | ConvertTo-Json
$reply = Invoke-WebRequest -Uri "$api/projects/p1/tasks" -Method Post -ContentType 'application/json' -Body $payload
$reply.StatusCode
$reply.Headers.Location
$reply.Content
~~~

预期状态为 201，Location 指向新任务，正文包含服务端分配的 ID 与标题。再 GET 该位置应返回同一项。若只是返回 200 和 {"success":true}，客户端无法按约定获取新资源。演示没有包含登录凭证，受保护 API 需使用自己的合法测试会话。

## 错误格式与兼容性

HTTP 状态传达通用结果，稳定业务码传达应用原因，例如 409 与 TASK_VERSION_CONFLICT。错误正文可采用 RFC 9457 的问题详情格式，或项目统一格式，但应说明字段、关联编号和可重试性。不要把数据库堆栈、SQL 或密钥放进消息。

耗时导出可创建 export-job，返回 202 与查询位置，让客户端观察状态；不能返回成功后让客户端永远不知道结果在哪里。创建请求在超时后可能已提交，幂等键应关联用户、请求语义与返回结果，并定义重复键但内容不同如何拒绝。

新增可选响应字段通常比删除字段兼容，但旧客户端可能也有严格解析器，所以仍需消费者验证。新增请求必填字段、改变分页结构或把 data 改成 result 都是契约变化，应与前端、测试和文档一起迁移。

## 练习与验收

为归档任务、批量删除和生成导出各写一份请求响应，说明资源模型和失败状态。验收时覆盖未登录、无权限、非法标题、未知 ID 与版本冲突；检查 204 没有正文，错误状态没有被统一改成 200。

## 官方参考

[HTTP 方法](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods) 与 [状态](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) 定义通用语义；[RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html) 定义问题详情。

[返回 Node.js 路线](./index.md) · [返回全栈课程](../../index.md)
