---
title: "NestJS 服务：从工程组织到持久化契约"
description: "以十篇独立课程学习 NestJS 的模块、依赖注入、请求管线、事务与测试。"
track: fullstack
stage: "04-后端服务开发"
order: 11
date: 2026-12-07
sources:
  - https://docs.nestjs.com/
---

# NestJS 服务：从工程组织到持久化契约

NestJS 运行在 Node.js 上，用模块、装饰器和依赖注入组织后端应用。本分支把框架机制落实到 WorkspaceHub 任务服务，适合已理解 HTTP、JavaScript 异步、TypeScript 类与模块的学习者。建议先完成本阶段通用后端课，再学习下面前八篇；随后先补 [第五阶段数据库与数据建模](../../05-数据库与数据建模/index.md)，尤其是 SQL 与事务，再回读第九、十篇并做项目。Nest 不能替代运行时、数据库和权限知识。

| 顺序 | 独立课程 | 学习成果 |
| --- | --- | --- |
| 1 | [NestJS 定位与工程](./01-NestJS定位与工程.md) | 区分运行时、框架、适配器并启动服务 |
| 2 | [Module 模块边界](./02-Module模块边界.md) | 用 imports、providers、exports 控制依赖可见性 |
| 3 | [Controller 请求映射](./03-Controller请求映射.md) | 明确路由、参数、响应体和状态码 |
| 4 | [Provider 与依赖注入](./04-Provider与依赖注入.md) | 理解运行时 token、实例与生命周期 |
| 5 | [DTO 与 ValidationPipe](./05-DTO与ValidationPipe.md) | 拒绝不可信输入并规范化合法字段 |
| 6 | [Guard 认证与授权](./06-Guard认证与授权.md) | 建立身份后在查询中落实资源归属 |
| 7 | [Filter 与 Interceptor](./07-Filter与Interceptor.md) | 分开异常映射和请求结果横切行为 |
| 8 | [配置与生命周期](./08-配置与生命周期.md) | 启动校验、就绪检查并释放资源 |
| 9 | [数据库访问与事务](./09-数据库访问与事务.md) | 持久化任务、幂等快照和条件更新 |
| 10 | [测试与接口契约](./10-测试与接口契约.md) | 从真实 HTTP 验证数据库与权限不变量 |

学习过程中，每篇的小实验在独立副本中执行；完成后回到完整项目验收，避免把某篇的简化内存实验误当成最终交付。[NestJS 任务服务项目](../../11-项目实战/12-NestJS任务服务项目.md) 提供启动、测试和跨用户操作步骤；仓库中的 `examples/fullstack-nest-lab` 包含可安装依赖与锁文件的 Node 24、Nest 11、SQLite 实现。

最终应能解释一条请求怎样经过 Guard、Pipe、Controller、Service 和 Repository；能证明越权返回 404、旧版本返回 409、重复创建只有一条记录；并在关闭应用再打开数据库后读回数据。这个示例没有搜索和工作项接口，不能据此宣称已兼容完整 Vue 项目。

[返回后端阶段](../index.md) · [返回全栈学习路线](../../index.md)
