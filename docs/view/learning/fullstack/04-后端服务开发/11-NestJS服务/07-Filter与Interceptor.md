---
title: "Filter 与 Interceptor"
description: "把异常映射与成功结果横切行为分开，保持真实状态码和可预测响应。"
track: fullstack
stage: "04-后端服务开发"
order: 7
date: 2026-12-07
sources:
  - https://docs.nestjs.com/exception-filters
  - https://docs.nestjs.com/interceptors
  - https://docs.nestjs.com/faq/request-lifecycle
---

# Filter 与 Interceptor

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

Filter 把未被处理的异常转换为 HTTP 响应；Interceptor 围绕后续执行过程观察、转换或补充行为。两者都能接触请求结果，但承担的契约不同。前置是熟悉 Controller 返回值与 Guard，避免把所有响应逻辑塞进同一个“通用包装器”，最终让真实状态码失去意义。

## 观察成功与失败经过哪里

普通请求先经历中间件、Guard，再进入 Interceptor 与 Pipe、控制器；成功结果沿 Interceptor 返回。异常可被 Filter 映射。Guard 在 Interceptor 之前拒绝的请求，不会自然进入某个控制器的计时逻辑，因此统计范围必须写清，不能把局部耗时当成整个入口耗时。

下面在副本替换 `src/main.ts`，构建并启动。Filter 对未知错误只公开通用消息，Interceptor 记录自身包围的执行时间，返回数据维持原契约。

~~~typescript
import 'reflect-metadata';
import { ArgumentsHost, CallHandler, Catch, Controller, ExceptionFilter,
  ExecutionContext, Get, HttpException, Injectable, Module, NestInterceptor,
  ConflictException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { finalize } from 'rxjs/operators';
import type { Response } from 'express';

@Catch()
class ErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const message = status >= 500 ? 'Internal server error'
      : error instanceof Error ? error.message : 'Request failed';
    host.switchToHttp().getResponse<Response>()
      .status(status).json({ error: { status, message } });
  }
}
@Injectable()
class TimingInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    const start = performance.now();
    return next.handle().pipe(finalize(() => {
      console.log({ handlerMs: Math.round(performance.now() - start) });
    }));
  }
}
@Controller('probe')
class ProbeController {
  @Get('ok') ok() { return { ok: true }; }
  @Get('conflict') conflict() { throw new ConflictException('Version stale'); }
  @Get('broken') broken() { throw new Error('private-database-detail'); }
}
@Module({ controllers: [ProbeController] })
class AppModule {}
async function main() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalFilters(new ErrorFilter());
  app.useGlobalInterceptors(new TimingInterceptor());
  await app.listen(3201, '127.0.0.1');
}
void main();
~~~

GET `http://127.0.0.1:3201/probe/ok` 预期 200 和 `{"ok":true}`；访问 conflict 预期 409；访问 broken 预期 500，响应中不得包含私有错误文本。三者都会触发本实验的计时记录，异常没有被错误地转换成 HTTP 200。

## 全局注册与依赖仍然有关

用 `new ErrorFilter()` 注册适合无依赖的小对象。Filter 或 Interceptor 如果依赖配置、日志器等 Provider，应通过模块中的 `APP_FILTER` 或 `APP_INTERCEPTOR` 交给容器创建，这样模块可见性和注入规则才一致。直接 new 一个需要依赖的类，然后手工补字段，会绕开生命周期管理。

成功响应不必为了“统一”强制套一层 data。完整任务服务明确返回 `{task}` 与 `{tasks}`，客户端和测试据此消费；错误是 `{error:{status,message}}`。若未来更换外层结构，需要同步接口契约、消费者与集成测试，不能只改一个 Interceptor。

异常对象的响应可能是字符串，也可能是包含消息数组的对象。校验失败时通常会出现多条字段消息，Filter 不应假定所有错误都是单行文本。转换时保留约定的数据形状，并为未知情况提供安全默认值。流式下载、服务端事件和二进制响应也不适合无条件经过 JSON 包装；横切规则越全局，就越需要列出它适用的响应类型，避免一次格式调整破坏原来能用的接口。

## 日志与恢复动作

未知数据库异常不应把 SQL、路径和调用栈返回客户端；服务器侧可用请求标识记录诊断信息。原始 Authorization 头应排除。校验错误可以保留可操作字段信息，冲突提示用户重新读取当前版本，内部错误则由服务端排查。错误映射负责表达失败，不负责偷偷重试整个非幂等操作。

验收时对三条路由记录状态与响应，再确认断言覆盖未知错误文本不泄漏。完整项目的回滚测试故意触发 SQLite 写失败，预期 500 且任务列表为空；只有错误体被隐藏、事务也确实回滚，才算同时满足表示层与持久化边界。

接口调用者应根据状态和公开字段决定恢复动作，不应解析日志文字，也不应依赖某个数据库驱动的原始错误消息。

## 官方参考

[异常 Filter](https://docs.nestjs.com/exception-filters)、[Interceptor](https://docs.nestjs.com/interceptors) 与[请求生命周期](https://docs.nestjs.com/faq/request-lifecycle) 解释各组件的执行范围。

[课程目录](./index.md) · [下一课：配置与生命周期](./08-配置与生命周期.md)
