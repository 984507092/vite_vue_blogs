---
title: Nest ExpressAdapter：框架组织与HTTP宿主
description: 使用官方ExpressAdapter创建真实Nest服务，分清Nest处理链、Express宿主和适配器相关API。
track: nest
stage: 09-HTTP框架与模块基础
order: 57
date: 2026-12-04
sources:
  - https://docs.nestjs.com/first-steps
  - https://docs.nestjs.com/controllers
  - https://github.com/nestjs/nest/tree/master/packages/platform-express
---

# Nest ExpressAdapter：框架组织与HTTP宿主

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 要理解的两层关系

前置是 Express、Nest Module 与 Controller。目标是看清 Nest 没有取代 HTTP 宿主，而是在上层组织依赖、路由元数据、Guard、Pipe 等行为。ExpressAdapter 将 Nest 的抽象操作映射到 Express。默认启动常使用 Express 平台，本课显式传入适配器，让这层关系可观察，也为下一课对比 Fastify 提供相同业务基础。

Controller 不是 Express 路由函数的简单别名。Nest 启动时扫描类与方法元数据，解析控制器依赖，构造自己的处理链，然后在底层宿主注册相应入口。请求到达后，底层解析与 Nest 管线协作，最终调用控制器。数据库、身份策略与业务存储仍由你的提供者实现，适配器不会因为“框架更高级”自动补齐。

## 显式创建与全局配置

包内 createNestApp 会创建根模块，导入笔记 FeatureModule 与审计模块，然后选择 ExpressAdapter。关键启动代码如下，完整模块和所有提供者都在 src/nest-app.ts，避免读者自己猜缺失注册。

```ts
const platform = new ExpressAdapter()
const app = await NestFactory.create(AppModule, platform, {
  logger: false, abortOnError: false,
})
app.setGlobalPrefix('api')
app.useGlobalPipes(new ValidationPipe({
  transform: true, whitelist: true, forbidNonWhitelisted: true,
}))
await app.init()
```

全局前缀意味着请求 /api/notes，而不是 /notes。ValidationPipe 对真实 DTO 类及其装饰规则做运行检查；如果只写接口或泛型，运行时元数据不一定存在，不能照样期待外部输入得到验证。transform 与显式类型转换也不等于允许所有任意转换，规则和失败断言要一起看。

app.init 完成容器与路由初始化，但尚未监听网络；listen 才启动对外服务。区分两者可以在测试中使用随机端口，也能在启动前发现依赖错误。实验用 abortOnError:false 把启动失败交给测试捕获，不通过直接结束整个测试进程来表达预期错误；生产启动策略应根据宿主明确设置。

## 标准响应与宿主专用响应

控制器返回普通对象时，Nest 通过适配层写响应，这种方式有利于保持业务与宿主分离。若注入 Express Response 并手工调用 res.json，就进入宿主专用处理方式，需要明确谁发送、状态和响应头如何设置，以及是否使用 passthrough。两种方式混用容易产生重复响应或绕过预期转换。

Express 中间件、Multer 上传等生态能力有自己的接口要求。迁移到 Fastify 时不能只换 bootstrap 一行就承诺所有插件仍能用；相同 Controller 公共 API 可以复用，并不意味着底层 Request、Response、插件和中间件全部互换。本实验刻意让业务控制器只依赖 Nest 抽象和 DTO，以便实际验证相同业务。

## 完整真实请求实验

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build` 后执行 `node lessons/lesson-06.mjs`。依赖固定 Nest12.6.3、Express5.3.0，strict 编译启用旧装饰器与元数据选项。

```js
import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('express', async (base, app) => {
  assert.equal(app.getHttpAdapter().getType(), 'express')
  assert.equal((await (await fetch(`${base}/api/health`)).json()).adapter, 'express')
  assert.equal((await fetch(`${base}/api/notes/not-a-number`)).status, 400)
  console.log('Nest ExpressAdapter + Controller + Pipe handled real HTTP')
})
```

support 调用真实 createNestApp，listen 环回随机端口，再使用 Node fetch，finally 关闭。适配器类型应为 express，健康响应也标明当前平台，非法编号由 ParseIntPipe 拒绝为 400。完整测试进一步验证创建、DTO 失败、查询和不存在资源，不只检查“应用能够实例化”。

## 故障定位与练习

测试应该使用与应用相同的平台包和编译流程。只手工调用一个控制器方法能检查部分逻辑，却不会经过Express正文解析、Nest参数Pipe与HTTP异常映射；二者各有价值，但报告中需要区分。

启动报缺平台包时检查独立 package-lock 与安装位置；HTTP404时先核对全局前缀和 Controller 前缀；参数没有校验时检查类元数据和全局 Pipe。不要通过在控制器里到处手工 new 服务绕过 DI 错误，这只会掩盖模块关系，还可能产生多个仓库实例。

练习画出请求从 Express 到 Guard、Pipe、Controller、Service 的路径，标出哪层知道路由元数据。再为一个普通对象返回值与一个手工 Response 写出资源责任对照，说明为何本实验选择前者。验收提供适配器类型、真实状态码、依赖版本和关闭结果，明确没有验证文件上传或代理部署。参考：[Nest First steps](https://docs.nestjs.com/first-steps)。

[上一课](./05-Fastify是什么.md) · [下一课](./07-NestFastifyAdapter.md) · [阶段目录](./index.md)
