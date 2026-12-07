---
title: Nest FastifyAdapter：相同业务与不同宿主
description: 使用官方FastifyAdapter运行相同Controller和Service，验证真实HTTP并识别插件、正文与响应的迁移边界。
track: nest
stage: 09-HTTP框架与模块基础
order: 58
date: 2026-12-04
sources:
  - https://docs.nestjs.com/techniques/performance
  - https://github.com/nestjs/nest/tree/master/packages/platform-fastify
  - https://fastify.dev/docs/latest/Reference/Server/
---

# Nest FastifyAdapter：相同业务与不同宿主

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 为什么单独做一节

前置是 Fastify 的 request/reply 与上一课 ExpressAdapter。目标是实际把同一组 Nest 业务模块运行在另一个宿主上，说明哪些契约保留、哪些能力需要重新验收。FastifyAdapter 是官方 Node 平台适配器，不是 Python FastAPI。安装名字、运行时和 HTTP 请求对象都不同，看到 Fast 开头不能凭名称猜测依赖。

本包使用 Nest12.6.3 与其 platform-fastify12.6.3，核对该适配器声明后锁定 Fastify5.12.8。保持相关 Nest 包同版本可以减少内部协议漂移，插件还需按 Fastify 主版本核对。只看到 npm 安装成功不等于所有插件兼容，启动、路由、正文与失败路径都要实际执行。

## 适配器与业务分离

包内 NotesService、FeatureModule、DTO 和 Controller 完全相同，仅创建时选择 FastifyAdapter。该控制器返回普通对象，参数使用 Nest 装饰器，所以没有直接依赖 Express Response。下面是实际创建分支的核心，完整代码仍在 src/nest-app.ts。

```ts
const platform = new FastifyAdapter({ logger: false, bodyLimit: 1024 })
const app = await NestFactory.create(AppModule, platform, {
  logger: false, abortOnError: false,
})
app.setGlobalPrefix('api')
app.useGlobalPipes(new ValidationPipe({
  transform: true, whitelist: true, forbidNonWhitelisted: true,
}))
await app.init()
```

HTTP 宿主负责自己的正文解析与网络处理，Nest 层继续执行 DTO 和业务规则。原生 Fastify 路由 schema 与 Nest ValidationPipe 不是自动互相生成的同一套系统；不能因为第五课原生路由带 schema，就断言所有 Nest DTO 已变成 Fastify JSON Schema。清楚每层实际配置了什么，才知道失败来自哪里。

## 插件与平台专用对象

Express 中间件使用 Express Request/Response 约定；Fastify 使用自己的实例、插件和生命周期。即便可以通过兼容桥接接入部分中间件，也不表示任意 Express 插件无修改可用。上传、静态文件、视图和认证等应按当前适配器文档选兼容插件，再用真实输入回归，不能把类型断言当成协议转换器。

控制器若使用 FastifyReply 手工发送，也会增加平台耦合，责任和标准对象返回不同。迁移时要检查响应状态、头部、流结束和异常；普通成功 JSON 相同只是第一步。SSE、multipart、大正文和断开取消尤其需要单独测试。本课程先证明基础 DTO、DI 和路由在两平台运行，不扩张为整套生产迁移验收。

## 完整实验

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build`，执行 `node lessons/lesson-07.mjs`。该观察脚本真实监听与请求，不使用替身适配器。

```js
import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('fastify', async (base, app) => {
  assert.equal(app.getHttpAdapter().getType(), 'fastify')
  assert.equal((await (await fetch(`${base}/api/health`)).json()).adapter, 'fastify')
  const response = await fetch(`${base}/api/notes`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'fastify adapter' }),
  })
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { id: 2, title: 'fastify adapter' })
  console.log('Nest FastifyAdapter used the same business service')
})
```

应用工厂的异步仓库先放入 seed 编号一，因此创建结果为二。响应正确证明容器已完成异步提供者、Controller 和 Service 真实参与，不只是健康路由单独可用。每次观察新建应用，内存仓库独立，所以编号重新开始，这是教学状态范围，不是跨进程持久存储。

## 测试边界与排错

两平台响应一致也不表示内部性能一致。应该用实际路由、相同数据与资源预算建立基线，记录等待外部依赖与处理本地正文各自的开销。如果主要时间在模型生成或数据库查询，单换HTTP宿主可能几乎不改变用户体验；不能以框架名称代替瓶颈证据。

Fastify 原生还提供注入测试工具，可以在不监听 TCP 的情况下测试请求管线。它很有价值，但和本包 fetch 真实监听验证范围不同。阅读测试报告时说明使用哪种传输，而不是把任何返回200都叫“真实网络联调”。本实验 finally app.close，避免插件或监听保留导致进程不退出。

遇到 unsupported media type，检查 Content-Type 与已注册解析器；正文过大核对 bodyLimit；路由未初始化则核对 init/listen 和插件注册时点。不要为解决一个输入问题全局放开所有解析限制。练习列一个迁移清单，分别覆盖标准 JSON、文件、流和原生响应，标记本课已测与未测。验收能够给出双平台相同业务测试结果，并解释公共抽象和宿主扩展各自的边界。参考：[官方适配器源码](https://github.com/nestjs/nest/tree/master/packages/platform-fastify)。

[上一课](./06-NestExpressAdapter.md) · [下一课](./08-FastAPI是什么.md) · [阶段目录](./index.md)
