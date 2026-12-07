---
title: 后端服务开发：Node.js、NestJS 与 Python
description: 从运行时和语言基础进入三条实现路线，贯通请求、依赖、校验、权限、数据、测试和交付。
---

# 后端服务开发：Node.js、NestJS 与 Python

先学[三条路线的定位与顺序](./00-NodeNestPython学习顺序.md)，再按已有语言基础选择。Node.js 是运行时，NestJS 是运行在 Node.js 上的框架；Python 是另一门语言，本课程用 FastAPI 组织其 Web 服务。三者不处于同一个抽象层，但可以围绕相同业务比较。

## Node.js 与通用后端基础

前置是 JavaScript、TypeScript、HTTP 和会话。[Node.js 独立路线](./10-NodeJS服务/index.md)收纳原十篇正文，使用原生HTTP帮助观察框架背后的机制；旧URL提供兼容跳转；后端共有的接口、权限与事务原则也可在Python分支交叉阅读。

- [Node事件循环](./10-NodeJS服务/01-Node事件循环.md)
- [路由与中间件](./10-NodeJS服务/02-路由与中间件.md)
- [分层与依赖注入](./10-NodeJS服务/03-分层与依赖注入.md)
- [运行时校验](./10-NodeJS服务/04-运行时校验.md)
- [REST接口设计](./10-NodeJS服务/05-REST接口设计.md)
- [认证与密码存储](./10-NodeJS服务/06-认证与密码存储.md)
- [授权与资源归属](./10-NodeJS服务/07-授权与资源归属.md)
- [文件上传与对象存储](./10-NodeJS服务/08-文件上传与对象存储.md)
- [分页与并发修改](./10-NodeJS服务/09-分页与并发修改.md)
- [错误处理与优雅关闭](./10-NodeJS服务/10-错误处理与优雅关闭.md)

## NestJS 服务路线

[NestJS 阶段顺序](./11-NestJS服务/index.md)：定位与工程 → Module → Controller → Provider/DI → DTO/Pipe → Guard → Filter/Interceptor → 配置与生命周期 → 数据访问/事务 → 测试。已有JS/TS后可进入，不需要把Python作为前置。

[运行 NestJS 任务服务项目](../11-项目实战/12-NestJS任务服务项目.md)。

## Python 服务路线

[Python 阶段顺序](./12-Python服务/index.md)：环境/venv → 数据类型与容器 → 函数/模块/异常 → 类型/Pydantic → async/ASGI → FastAPI请求 → Depends/资源 → 身份/归属 → 数据会话/事务 → 后台任务 → 测试 → 配置/部署/关闭。Python背景可以直接从这条路线起步，不要求先掌握Node。

[运行 Python 任务服务项目](../11-项目实战/13-Python任务服务项目.md)。

## 用同一业务完成阶段验收

对三种实现分别验证：合法创建、非法输入、相同键重复请求、同键不同内容、Bob访问Alice资源、旧版本修改、重新连接后读取数据，以及写入失败后的回滚。框架错误码、生命周期与并发原理有差异，见[三栈接口与事务对照](./13-三栈接口与事务对照.md)。两条分支的数据库访问篇需要先完成[05数据库基础与事务](../05-数据库与数据建模/index.md)，再回读数据库与项目课。SQLite项目的持久化测试不能替代PostgreSQL行锁、隔离或生产部署验收；教学身份也不等于完整账户系统。

[返回全栈课程](../index.md)
