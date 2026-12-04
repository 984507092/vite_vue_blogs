---
title: 请求与生命周期
description: 用真实 Nest 容器、HTTP 请求和构造计数逐一理解中间件、三种作用域与参数装饰器。
track: nest
stage: 08-请求与生命周期
order: 8
date: 2026-12-04
---

# 请求与生命周期

前置是 [Provider 与注入](../01-环境与基础/05-Provider与依赖注入.md)、[Guard](../02-核心能力/03-Guard认证边界.md)和[生命周期](../05-高级进阶/02-生命周期与并发状态.md)。本阶段把原路线中较容易混淆的基础点各自展开，所有作用域由真实 Nest DI 创建，不用手工 `new` 伪造容器行为。

1. [Middleware：请求进入处理链之前](./01-Middleware请求链.md)
2. [Singleton scope：共享实例与状态边界](./02-Singleton作用域.md)
3. [Request scope：请求上下文与依赖传播](./03-Request作用域.md)
4. [Transient scope：按消费者创建实例](./04-Transient作用域.md)
5. [自定义参数装饰器：提取上下文与信任边界](./05-自定义参数装饰器.md)

下载 [Nest 项目](/learning/nest-knowledge-api.zip)，先在项目根目录 `npm ci`，再进入 `labs/lifecycle/` 执行 `npm test`。该实验复用锁定的 Nest 12.6.3、TypeScript 5.9.3，Node 24；不读主项目配置、不接数据库，不需要真实账号或 API key。测试使用随机环回端口并自行关闭。

完整源码包括 `app.ts`、`main.ts`、`lab.test.ts` 和 `scenario.mjs`。`npm run build` 后可分别执行 `node scenario.mjs middleware`、`singleton`、`request`、`transient`、`decorator`，每个命令都新建隔离应用，给出真实响应并断言关键行为。

完成标准：能预测两次请求后的实例数量，解释请求作用域为什么影响消费者，说明中间件和参数提取为什么都不是自动授权。新增实验不改变原知识库服务的启动和数据。

[上一阶段：HTTP框架与模块基础](../09-HTTP框架与模块基础/index.md) · [路线总览](../index.md) · [从本阶段第一课开始](./01-Middleware请求链.md) · [下一阶段：核心能力](../02-核心能力/index.md)
