---
title: Middleware：请求进入处理链之前
description: 理解中间件注册、next 的控制权和请求上下文，用真实 HTTP 验证它先于 Guard 与处理器执行。
track: nest
stage: 08-请求与生命周期
order: 47
date: 2026-12-04
sources:
  - https://docs.nestjs.com/middleware
  - https://docs.nestjs.com/faq/request-lifecycle
---

# Middleware：请求进入处理链之前

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

前置是 Controller、Module、HTTP 状态和 Guard。目标是把请求到达业务方法前的公共工作放在正确位置，理解继续、结束与出错三条控制路径。中间件可以观察请求和响应，但能够读取请求并不代表已经知道当前用户是谁。先完成本课的请求标识实验，再设计认证相关逻辑。

Nest 默认 Express 平台上的中间件沿用请求、响应和 next 的模型。它适合生成请求标识、建立日志起点、处理某些公共头部和接入已有 Express 能力。Guard 更适合结合当前路由的策略决定能否访问；Pipe 处理参数转换与验证；Interceptor 可以围绕处理结果做工作。能在中间件里写代码，不表示所有横切需求都应挤到这里。

## 注册与控制权

一个带 use 方法的类不会因为存在于磁盘就自动处理请求。要通过模块的 configure 与 MiddlewareConsumer 注册，并明确匹配哪些路由。实验使用三个实际 Controller 类型注册，避免依赖不同路由库版本的通配字符串写法。全局与模块级注册还有范围、顺序和注入方式差异，排错时应先确认注册位置，再检查业务代码。

当工作完成且请求应继续时，调用 next。若中间件已经发送响应，就应返回并结束自己的路径，不再继续让处理器重复发送。next 不是“等待后面整条请求链完成”的 Promise；在它之后计算总耗时，不能准确代表响应已结束。需要观察结束时，应订阅响应完成或关闭事件，并保证监听清理与一次记录，不能靠函数返回推断网络发送状态。

发生异常也要有明确归属。同步抛错、异步拒绝和 next(error) 的处理取决于注册方式及适配器，使用当前版本验证；不要开启一个脱链 Promise 后立即 next，再期待后续链自动捕获它的错误。日志写入、外部认证等等待必须有预算，不能让一个公共中间件无限拖住所有接口。

## 实验源码中的关键实现

完整工程在 [Nest 下载包](/learning/nest-knowledge-api.zip) 的 `labs/lifecycle/`。下面是实际 app.ts 的核心逻辑，类型和模块注册也在同一个文件中，不需要修改主知识库应用。

```ts
@Injectable()
class TraceMiddleware implements NestMiddleware {
  use(request: LabRequest, response: Response, next: NextFunction) {
    request.labTraceId = randomUUID()
    request.labEvents = ['middleware']
    response.setHeader('x-lab-request-id', request.labTraceId)
    next()
  }
}

class LabModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TraceMiddleware)
      .forRoutes(SingletonController, ScopeController, ContextController)
  }
}
```

前一个片段创建服务端请求标识，后一个片段说明匹配范围；完整文件为模块附加了 Module 元数据，并由 NestFactory 初始化。没有把用户传来的同名头部直接当成内部标识。若需要保留外部追踪信息，应把它作为单独、受限、经过验证的字段记录，不能让它覆盖内部身份或形成日志注入。

## 从零运行与观察

先在解压的 nest-knowledge-api 根目录安装锁定依赖，再进入实验。Node 24、Nest 12.6.3、TypeScript 5.9.3；本实验不读取主项目 .env。

```sh
npm ci
cd labs/lifecycle
npm run build
node scenario.mjs middleware
npm test
```

若希望自己写观察脚本，可将下面完整代码保存到本实验目录 observe.mjs，编译后执行 `node observe.mjs`。它真正建立环回 HTTP 连接，并在 finally 关闭应用。

```js
import assert from 'node:assert/strict'
import { createLab } from './dist/app.js'
const app = await createLab()
try {
  await app.listen(0, '127.0.0.1')
  const response = await fetch(`${await app.getUrl()}/context`, {
    headers: { 'x-lab-request-id': 'forged' },
  })
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.traceId, response.headers.get('x-lab-request-id'))
  assert.notEqual(body.traceId, 'forged')
  assert.deepEqual(body.events, ['middleware', 'guard', 'handler'])
  console.log(body)
} finally {
  await app.close()
}
```

Guard 在实验里只记录阶段并返回 true，不做认证。参数装饰器从中间件建立的字段取值，处理器最后记录 handler。输出中的随机标识每次不同，阶段数组相同；测试核对顺序与标识来源，不把具体 UUID 写死。

## 故障、取舍与验收

遗漏 next 且没有发送响应会让请求悬挂；发送后仍 next 可能导致重复响应；漏注册会让后续参数装饰器发现上下文缺失。把模块中的 middleware 开关关闭，再运行装饰器场景，会得到受控错误，这是配置前置丢失，不应伪装成正常空数据。不要仅在浏览器看到转圈就反复重启，先定位请求停在哪一层。

不要把完整 request、Cookie 或 Authorization 写进共享数组当日志，既可能泄露秘密，也会保留连接和大对象。仅记录必要的脱敏字段与内部请求标识。请求标识有助定位问题，但不是用户身份、权限凭证或幂等键；相同标识也不代表两次业务可以直接去重。

练习给不需要此上下文的独立健康路由规划匹配范围，解释为什么不必让它访问数据库。再制造“没有 next”和“提前响应”两种行为，在隔离副本中观察并恢复。验收提交路由范围、执行顺序、正常响应、缺失前置错误与资源关闭结果，能够说明中间件、Guard、Pipe 各自的责任。

参考：[Nest Middleware](https://docs.nestjs.com/middleware)、[请求生命周期](https://docs.nestjs.com/faq/request-lifecycle)。

[上一课](../09-HTTP框架与模块基础/18-装饰器工厂与元数据.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./02-Singleton作用域.md)
