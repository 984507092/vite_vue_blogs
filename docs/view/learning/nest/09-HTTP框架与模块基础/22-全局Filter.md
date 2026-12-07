---
title: "全局Filter：useGlobalFilters与APP_FILTER"
description: "用注入配置与HttpAdapterHost形成受控错误响应，解释异常层、宿主适配与已发送响应的限制。"
track: nest
stage: 09-HTTP框架与模块基础
order: 73
date: 2026-12-04
sources:
  - https://docs.nestjs.com/exception-filters
  - https://docs.nestjs.com/faq/http-adapter
---

# 全局Filter：useGlobalFilters与APP_FILTER

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标、前置与异常归属

前置是HTTP状态、Guard与异常过滤器。目标是把请求处理链抛出的异常映射成稳定公开响应，同时保留正确失败状态，不泄露内部细节。Filter不是万能try/catch，它工作在对应请求异常边界内。独立定时器、未等待Promise和事件监听的失败不必然回到这个HTTP请求，不能因为配置了全局Filter就不再管理后台错误。

框架已有默认异常层。自定义Filter适合统一公开字段、关联标识和错误政策，不是为了把所有错误都改成200。认证失败、输入错误和内部故障含义不同，客户端重试行为也不同。实验保留HttpException的状态，公开固定错误码；未知异常用500和internal_error，不返回私有message或stack。

## 原理图解

将正常请求链与异常出口分开画：Guard、Pipe或处理器抛出后，异常进入相应Filter；正常返回仍由Interceptor与响应适配层处理。方法、控制器与全局Filter有各自范围，不要假设异常必定沿每个Filter逐层传递。多个全捕获Filter叠加时，需要明确哪个实际接管，不靠顺序猜测。

## 容器注入与平台抽象

PublicErrorFilter注入GlobalSettings，给错误加applicationId，并注入HttpAdapterHost写响应。它不直接调用Express res.json，因此示例保持宿主操作抽象。核心实现如下，完整类与导入在src/global-app.ts。

```ts
@Catch()
@Injectable()
export class PublicErrorFilter implements ExceptionFilter {
  constructor(private readonly adapters: HttpAdapterHost, private readonly settings: GlobalSettings) {}
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<unknown>()
    const adapter = this.adapters.httpAdapter
    if (adapter.isHeadersSent(response)) { adapter.end(response); return }
    const status = error instanceof HttpException ? error.getStatus() : 500
    const codes: Record<number, string> = {
      400: 'invalid_input', 401: 'authentication_required',
      403: 'forbidden', 404: 'not_found',
    }
    adapter.reply(response, {
      error: codes[status] ?? 'internal_error', applicationId: this.settings.id,
    }, status)
  }
}
```

module模式把APP_FILTER绑定useExisting:PublicErrorFilter；imperative模式调用useGlobalFilters(app.get(PublicErrorFilter))。二者都取得容器创建的实例。启动文件里手工new一个需要HttpAdapterHost的类，不能期待Nest自动补依赖；但传入已经由容器取得的实例完全可以保留DI，不能一概说useGlobalFilters不支持注入。

## 完整实验与可观察结果

下载[实验包](/learning/http-frameworks-lab.zip)，根目录`npm ci`、`npm run build`后执行`node lessons/lesson-22.mjs`。输入是已认证的故意失败路由，观察实际状态与公开正文。

```js
import assert from 'node:assert/strict'
import { createGlobalApp, GlobalSettings, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const response = await fetch(`${await app.getUrl()}/global/fail`, {
      headers: { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}` },
    })
    const body = await response.json()
    assert.equal(response.status, 500)
    assert.deepEqual(body, { error: 'internal_error', applicationId: app.get(GlobalSettings).id })
    assert.equal(JSON.stringify(body).includes('private_failure_detail'), false)
    console.log(mode, 'DI-aware filter preserved status and hid internals')
  } finally { await app.close() }
}
```

两模式都应该500，正文包含本应用id且不含private_failure_detail。其他测试还验证Guard的401/403与Pipe的400通过该异常层形成受控响应。applicationId只用来关联实验容器，不代替生产请求追踪id；真实诊断需要每次请求自己的关联值，并以脱敏日志保存内部原因。

## 已经开始响应怎么办

错误结构中的应用标识只用于定位当前容器，不能把它当用户可用的身份令牌。真实请求还需要独立关联值，避免并发故障全部混在同一个日志记录里；公开响应与内部诊断各自保留必要证据。

如果响应头已发送，不能再重新设置500与一份完整JSON。例子结束已有响应，但不声称这是所有流式协议的通用恢复；SSE或文件传输需要客户端识别提前结束、业务完成标记与重试范围。捕获异常不等于撤回已发送字节，也不等于回滚数据库或外部副作用。

HTTP Filter中的switchToHttp明确限定了传输。WebSocket、RPC和队列异常有不同上下文与公开协议，应单独设计。过滤器若自己再次抛错，原错误可能被掩盖；内部日志也可能失败，不能让记录机制无限递归。公开错误保持最小稳定结构，诊断细节在受控日志边界处理。

练习为一种业务冲突定义409公开码，同时让未知错误仍为500；再解释流开始之后为什么无法切换成普通错误JSON。验收提交两种注册的真实响应、内部信息未外泄的断言与错误发生范围，明确事件错误不会自动流回HTTP Filter。参考：[Nest异常过滤器](https://docs.nestjs.com/exception-filters)。

[上一课](./21-全局Guard.md) · [下一课](./23-全局Interceptor.md) · [阶段目录](./index.md)
