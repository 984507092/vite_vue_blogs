---
title: "全局Interceptor：useGlobalInterceptors与APP_INTERCEPTOR"
description: "围绕真实调用流包装成功值并在失败时清理，区分Observable结束、网络交付与Guard前置拒绝。"
track: nest
stage: 09-HTTP框架与模块基础
order: 74
date: 2026-12-04
sources:
  - https://docs.nestjs.com/interceptors
  - https://rxjs.dev/api/operators/finalize
---

# 全局Interceptor：useGlobalInterceptors与APP_INTERCEPTOR

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

前置是Observable基本概念、Guard和Filter。目标是在处理器执行前后组织共同逻辑，能够区别成功映射与所有结束路径清理。Interceptor拿到ExecutionContext与CallHandler，通过next.handle连接后续调用；不调用它也可能形成缓存或短路响应，但那是明确策略，不能不小心漏调用导致业务方法永远不执行。

本课将成功结果包装为data与applicationId，同时统计进入和结束次数。它不是认证入口：Guard在它之前运行，未认证拒绝不会触发本Interceptor。也不是事务协调器：处理流失败或取消并不自动撤回外部邮件、模型调用和已经提交的数据。

## 原理图解

正常方向为Guard→Interceptor前置→参数Pipe→Handler→Interceptor映射→响应；异常或取消会终止对应流并触发finalize，再进入适当异常出口。多个Interceptor通常形成嵌套包裹，返回方向与进入方向不同，不宜把它们都画成同向顺序执行的普通中间件。Filter处理异常，map只转换成功值，两者职责不可互换。

## 实际实现与DI

完整实现位于src/global-app.ts，依赖注入GlobalSettings与GlobalExecutionState。状态仅记录受限教学计数，不保存请求正文或凭据。

```ts
@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  constructor(private readonly settings: GlobalSettings, private readonly state: GlobalExecutionState) {}
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    this.state.interceptorStarted += 1
    return next.handle().pipe(
      map(data => ({ data, applicationId: this.settings.id })),
      finalize(() => { this.state.interceptorFinished += 1 }),
    )
  }
}
```

module模式使用APP_INTERCEPTOR的useExisting，imperative模式调用useGlobalInterceptors(app.get(EnvelopeInterceptor))。类是先由容器创建的，所以配置与计数依赖在两种方式下都有效。若APP_INTERCEPTOR用useClass并同时另注册类，应该说明是否期待两个实例；不要让测试app.get得到的对象与真实全局对象恰好不同。

## 完整运行与输入输出

下载[实验包](/learning/http-frameworks-lab.zip)，`npm ci`、`npm run build`，执行`node lessons/lesson-23.mjs`。两模式依次运行成功、处理器失败和Guard拒绝三条路径。

```js
import assert from 'node:assert/strict'
import { createGlobalApp, GlobalExecutionState, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const headers = { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}` }
    const body = await (await fetch(`${base}/global/identity`, { headers })).json()
    assert.equal(body.data.id, body.applicationId)
    await (await fetch(`${base}/global/fail`, { headers })).json()
    const state = app.get(GlobalExecutionState)
    assert.equal(state.interceptorStarted, 2)
    assert.equal(state.interceptorFinished, 2)
    await (await fetch(`${base}/global/identity`)).json()
    assert.equal(state.interceptorStarted, 2)
    console.log(mode, 'success transformation, error finalization, guard-before-interceptor verified')
  } finally { await app.close() }
}
```

预期成功体被包装，失败没有成功data外壳，前两次都finalize；未认证请求由Guard先拒绝，进入计数不增加。由此不能把interceptorFinished计数当成服务收到的全部请求数。如果要完整访问审计，需要在更早合适层记录，并仍对失败与敏感信息做控制。

## finalize不等于客户端已收到

finalize在Observable完成、错误或取消订阅时运行，用于释放该流拥有的计时器、订阅与计数。它不直接证明最后一个TCP字节已交付，也不说明远端浏览器完成渲染。网络断开后某些底层工作可能仍继续，必须向实际API传取消信号，不能只在这里减计数就宣称生成已停止。

普通JSON统一包装适合固定契约，但不应盲目用于文件、HTML或SSE。流可能产生多次值，包装会改变协议；手工宿主响应也可能绕过预期返回映射。按端点类型配置，避免把下载二进制塞进data或破坏事件流格式。成功映射也不负责校验内部结果的所有公开字段，仍需输出契约。

## 故障与练习验收

若计数进入后不释放，检查流是否永不完成、有没有漏取消订阅或脱链任务；若控制器不执行，检查next.handle是否被调用。catchError恢复会改变失败语义，不要为消除错误日志统一返回空成功对象。计时应说明测的是处理流还是完整网络生命周期，避免精确名称配上错误测量范围。

练习再加一个第二Interceptor，用数组记录进入与离开，预测嵌套顺序；明确仅在隔离副本实验后恢复。验收提交成功包装、异常清理、Guard前置拒绝三项结果，列出文件和流端点不该机械包装的原因。参考：[Nest Interceptors](https://docs.nestjs.com/interceptors)。

[上一课](./22-全局Filter.md) · [下一课](./24-监听与优雅退出.md) · [阶段目录](./index.md)
