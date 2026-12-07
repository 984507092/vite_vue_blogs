---
title: "Controller 请求映射"
description: "组合路径与参数装饰器，明确控制器的响应体、状态码和适配边界。"
track: fullstack
stage: "04-后端服务开发"
order: 3
date: 2026-12-07
sources:
  - https://docs.nestjs.com/controllers
  - https://docs.nestjs.com/fundamentals/execution-context
---

# Controller 请求映射

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

Controller 是 HTTP 与应用用例之间的适配层。它解释路径、请求体和头，调用业务服务，再决定返回状态与可公开数据。前置是理解 Module 注册机制与 HTTP 方法。控制器不应因为已经拿到请求对象，就顺便连接数据库、判断所有业务规则和发送外部通知。

## 一条路径由谁组成

最终地址通常由全局前缀、控制器前缀和方法路径组成：`api`、`tasks`、`:id` 组合为 `/api/tasks/:id`。`@Param` 读取路径参数，`@Query` 读取查询参数，`@Body` 读取解析后的请求体，`@Headers` 读取请求头。读取成功不代表内容合法，运行时校验将在 DTO 一课完成。

以下是独立路由实验。在示例副本替换 `src/main.ts`，运行 `npm run build` 和 `node dist/main.js`。实验只返回输入，不创建真实任务，便于观察 HTTP 映射。

~~~typescript
import 'reflect-metadata';
import { Body, Controller, Get, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Controller('echo')
class EchoController {
  @Get(':id')
  read(@Param('id') id: string, @Query('view') view?: string) {
    return { id, view: view ?? 'summary' };
  }
  @Post()
  @HttpCode(200)
  echo(@Body() input: unknown) {
    return { received: input };
  }
}
@Module({ controllers: [EchoController] })
class AppModule {}

async function main() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  await app.listen(3201, '127.0.0.1');
}
void main();
~~~

GET `http://127.0.0.1:3201/api/echo/42?view=detail` 预期返回 `{"id":"42","view":"detail"}`，注意 id 仍是字符串。POST 同一路由前缀、发送 JSON `{"title":"Read"}`，预期 200 和 `received` 对象。方法没有 `@HttpCode(200)` 时，Nest 对普通 POST 默认采用 201；状态码也是契约的一部分。

## 让返回值交给框架发送

通常直接返回对象，Nest 负责 JSON 序列化和发送。异步方法返回 Promise，框架等待它完成；不要发出响应后再返回第二个对象。确实需要设置动态状态码时，可以使用 `@Res({ passthrough: true })`，只修改状态或头，再返回对象，让 Nest 完成发送。

完整任务服务正好需要这个能力：首次 POST 创建返回 201，同一幂等键重放返回 200，而响应体都为 `{task}`。Controller 从 Service 得到 `replayed` 标志，设置响应状态后返回任务。不要把状态判断写成“所有 POST 都是 201”，否则客户端无法区分新建和重放。

直接使用不带透传的 Express `Response` 会切换到自己管理响应的模式，也会让代码依赖具体适配器。下载或流式响应有这种需要，但普通 JSON 接口优先保留框架路径。Controller 返回的对象还应避免夹带教学 Token、内部 SQL 或完整请求头。

读取参数时还要区分缺失与空值。没有查询参数时可以使用明确默认值，传入空字符串是否有效则由接口规则决定。重复的查询参数、数组形式和特殊字符也不能只凭类型注解猜测。对未来增加的列表过滤，应先写接受哪些形式，再让 Pipe 产生统一输入，避免服务层反复判断来自哪一种 HTTP 编码。响应字段同样属于公开边界，仓储返回更多内部列时，不能因此自动把这些列全部发送给客户端。

## 可观察的失败与练习

路径少写 `/api` 通常得到 404；路径正确但使用了错误方法，也不会自动落到预期处理器。查询字符串里的 `version=1` 不会凭 TypeScript 注解变成数字，需要 Pipe 明确转换或拒绝。把它写成 `number` 只能影响编译器，不能替代请求边界校验。

验收时，用终端记录 GET 与 POST 的状态码和响应体，再移除 `@HttpCode` 比较差别。接着在完整项目找到读取 actor、读取幂等头、决定 201/200 的位置，说明这些行为为什么属于 HTTP 适配边界，而任务归属与数据库事务必须继续向下落实。

## 官方参考

[控制器](https://docs.nestjs.com/controllers) 覆盖参数和响应；[执行上下文](https://docs.nestjs.com/fundamentals/execution-context) 解释请求适配信息。

[课程目录](./index.md) · [下一课：Provider 与依赖注入](./04-Provider与依赖注入.md)
