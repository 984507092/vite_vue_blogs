---
title: "NestJS 定位与工程"
description: "区分 Node 运行时、Nest 框架与 HTTP 适配器，建立可重复的 TypeScript 服务工程。"
track: fullstack
stage: "04-后端服务开发"
order: 1
date: 2026-12-07
sources:
  - https://docs.nestjs.com/first-steps
  - https://docs.nestjs.com/faq/http-adapter
  - https://www.typescriptlang.org/tsconfig/emitDecoratorMetadata.html
---

# NestJS 定位与工程

<MechanismDiagram id="nest-application-lifecycle" title="应用生命周期：初始化、接入、排空与资源释放" />

**读图：** 左列从解析提供者、等待初始化到应用启动，再进入监听接入。右列由主动 close 或已启用的关停信号触发：先停止接收新工作并通知长任务，在预算内排空，再按依赖释放资源。箭头表示应满足的生命周期依赖，不把所有钩子误画成固定业务顺序；同模块内和跨模块钩子的精确顺序需依当前框架契约，业务仍须跟踪自己的任务。

NestJS 是组织服务器代码的应用框架，Node.js 是执行 JavaScript 的运行时，Express 或 Fastify 是处理 HTTP 的适配层。三者回答不同问题：Node 提供事件循环和文件访问，适配器接收连接，Nest 组合模块、路由与依赖。引入 Nest 后，CPU 密集计算仍会阻塞主线程，数据库事务仍需要自己设计。

## 从能够启动到能够解释

前置是掌握 TypeScript 类、模块导入和 HTTP 方法。先在终端检查 `node --version`，本分支示例要求 Node 24 及以上，因为完整项目使用内置 `node:sqlite`。Nest 自身与内置数据库的最低版本要求要分开判断。本课程明确使用 Nest 11；依赖锁文件记录实际安装版本，不随全局 CLI 更新而改变。

复制 `examples/fullstack-nest-lab` 到实验目录，运行 `npm ci`。该目录已有 TypeScript 配置，包含 `experimentalDecorators` 和 `emitDecoratorMetadata`，并在入口加载 `reflect-metadata`。下面将副本的 `src/main.ts` 替换为完整最小程序，运行 `npm run build`，再运行 `node dist/main.js`。这个实验不读取项目的教学 Token 配置。

~~~typescript
import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Controller('health')
class HealthController {
  @Get('live')
  live() { return { status: 'ok' }; }
}

@Module({ controllers: [HealthController] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(3201, '127.0.0.1');
}
void bootstrap();
~~~

请求 `http://127.0.0.1:3201/api/health/live`，预期 HTTP 200 和 `{"status":"ok"}`；请求 `/health/live` 则找不到路由。`@Controller` 和 `@Get` 保存映射元数据，启动时由 Nest 扫描；装饰器本身没有立即创建监听端口。监听行为发生在 `app.listen`，所以导入某个类不应顺便启动服务器。

## 工程入口承担什么责任

组合入口负责创建应用、安装全局请求规则、监听和关闭。业务规则放进 Provider，接口适配放进 Controller，数据库连接由持有它的 Provider 释放。完整项目另导出 `createApplication`，测试可以创建相同应用并监听随机端口，不必启动固定的 3201，也不必给每个依赖写假对象。

选择 Nest 的收益是共享组织约定，代价是理解容器、元数据与请求管线。只有一个小脚本时，原生 HTTP 可能更直接；模块持续增加、多人维护一致边界时，这些约定更有价值。更换 Fastify 适配器不会自动验证原来依赖 Express 请求对象的代码，切换时仍须跑接口契约测试。

构建成功只说明源码能被编译，并没有发出任何 HTTP 请求。启动成功还要验证路径是否挂载、状态码是否正确、资源是否就绪。学习时把“依赖安装、静态构建、真实请求、业务验收”分别记录，可以准确定位失败发生在哪一步。将来加入容器镜像，也要保留同一套可重复的检查，而不是看到进程存在就宣布系统可用。

## 失败定位与验收

端口占用时先停止本实验进程或换端口，不要误把别的服务响应当成成功。依赖无法解析时确认在示例目录运行 `npm ci`；装饰器相关编译报错先看本地 `tsconfig.json`，不要用全局 TypeScript 猜测配置。修改源码后需要重新构建，执行旧 `dist` 不能证明改动有效。

验收时分别指出运行时版本、框架版本和 HTTP 适配器，并从空终端完成安装、构建、请求、关闭。最后恢复完整项目入口，再进入模块课程，避免把这个仅含健康检查的实验当成任务服务。

## 官方参考

[Nest 首个应用](https://docs.nestjs.com/first-steps) 说明启动结构；[HTTP 适配器](https://docs.nestjs.com/faq/http-adapter) 解释平台边界；[元数据编译选项](https://www.typescriptlang.org/tsconfig/emitDecoratorMetadata.html) 解释编译配置。

[课程目录](./index.md) · [下一课：Module 模块边界](./02-Module模块边界.md)
