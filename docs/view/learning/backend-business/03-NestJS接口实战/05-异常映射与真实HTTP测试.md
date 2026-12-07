---
title: "异常映射与真实 HTTP 测试：验证两套入口遵守同一契约"
description: "在SaaS订单真实应用中解释异常映射与真实 HTTP 测试，包含运行实验、失败路径和工程边界。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 5
date: 2026-12-07
sources:
  - https://docs.nestjs.com/exception-filters
  - https://docs.nestjs.com/fundamentals/testing
  - https://nodejs.org/docs/latest-v24.x/api/test.html
---

# 异常映射与真实 HTTP 测试：验证两套入口遵守同一契约

<MechanismDiagram id="saas-http-transaction-error-boundary" title="异常映射与数据库回滚的责任边界" />

**读图：** 请求通过Guard和DTO后进入订单命令，事务内部检查成员、归属、版本和状态。左侧正常分支先COMMIT再响应成功；右侧失败分支在领域先ROLLBACK，之后才由Filter或Node错误映射器输出安全状态。Guard及DTO失败直接进入错误出口，尚未产生业务写入。若COMMIT后网络断开，响应未知不代表事务失败，调用方应保留幂等键核对。

本课目标是把领域错误稳定翻译成HTTP，并用真实监听端口覆盖Guard、Pipe、Controller、Service和数据库整条链。前置是前四课。运行 `npm test` 会先严格编译Nest，再通过Node test runner串行执行 `test/*.test.cjs`；它不是仅mock掉Service的单元测试，也不会连接生产数据库。

## 错误类型决定公开信息

共享AppError携带status、code和可公开message。例如VERSION_CONFLICT映射409、NOT_FOUND映射404、TENANT_FORBIDDEN映射403。Nest的ValidationPipe抛HttpException，Filter将其统一为422及VALIDATION；未知错误映射500和通用消息，不把SQL、文件路径、密钥或堆栈送给客户端。Node入口调用相同publicError处理领域失败，因此客户端不用根据框架解析两种完全不同响应。

Catch全局Filter的职责是输出协议，不承担撤销事务。事务在domain的try/catch里ROLLBACK后才把错误向外抛；若Filter仅把异常改成409而底层已经半写入，接口看起来规范也无济于事。相反，失败事务回滚后Filter可以安全发送对应状态。HTTP响应写出失败还可能发生在COMMIT之后，这种未知结果要依靠幂等重试解决。

项目错误契约：认证401、tenant或路由能力403、不可见资源404、状态/版本/库存/幂等冲突409、输入422、媒体类型415、正文过大413。客户端应对错误类别制定不同动作。422原样重试仍错，401需要重新认证，403需要权限或工作空间调整，409应刷新或处理库存，超时则保留原幂等键核对结果。不能把所有非200都交给无限重试器。

## 为什么要启动真实端口

直接new Controller再调用方法不会触发全局Guard、ValidationPipe、HTTP头解析或字节限额，可能在测试里通过、实际接口却接受字符串数量。test/http.test.cjs分别创建Node和Nest应用，监听系统随机端口，使用fetch发送真实请求，读取状态与正文。每个场景拥有独立临时SQLite文件，因此不同用例不会争抢同一份两件fixture库存。

随机端口避免旧进程或并行任务占用固定3521。清理函数关闭应用与数据库并移除自身临时目录；测试失败也执行清理，不污染读者本地.data。测试默认单worker，符合普通开发机资源约束。数据库竞争那一项特意创建三条独立Worker连接，它是用来覆盖多连接写入，而不是以“更多线程”提高测试吞吐。

## 完整实验：用HTTP断言错误和提交结果

先运行 `npm run build`，把下面JS存为 `lesson.cjs`，执行 `node lesson.cjs`。它测试经过真实Guard和DTO的请求，并在最后观察数据库证明无效输入没有副作用。

```js
const assert = require('node:assert/strict');
const { createApplication, createDomain } = require('./dist/app.js');
const { issueToken } = require('./shared/auth.cjs');
async function main() {
  const domain = createDomain(':memory:');
  const secret = 'lesson-only-' + 't'.repeat(48);
  const app = await createApplication({ domain, secret });
  try {
    await app.listen(0, '127.0.0.1');
    const url = await app.getUrl() + '/api/v1/orders';
    const missing = await fetch(url);
    assert.equal(missing.status, 401);
    await missing.arrayBuffer();
    const headers = {
      authorization: 'Bearer ' + issueToken('buyer-a', secret),
      'x-tenant-id': 'tenant-a', 'content-type': 'application/json',
      'idempotency-key': 'http-proof'
    };
    const invalid = await fetch(url, {
      method: 'POST', headers,
      body: JSON.stringify({ items: [{ skuId: 'sku-1', quantity: '1' }] })
    });
    assert.equal(invalid.status, 422);
    assert.equal((await invalid.json()).error.code, 'VALIDATION');
    assert.equal(domain.inspect('tenant-a').orders, 0);
    const ok = await fetch(url, {
      method: 'POST', headers,
      body: JSON.stringify({ items: [{ skuId: 'sku-1', quantity: 1 }] })
    });
    assert.equal(ok.status, 201);
    console.log('HTTP proof:', missing.status, invalid.status, ok.status,
      (await ok.json()).data.totalMinor);
  } finally { await app.close(); domain.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

预期 `HTTP proof: 401 422 201 1990`。正确输入复用先前失败请求的键可以成功，因为非法DTO在事务前已经拒绝，幂等记录从未写入。每个Response都读取正文，避免未消费响应在大批测试中占用连接资源。断言失败会使进程非零退出，自动化才能判定失败，不能只是console.log一个“预期结果”。

## 验收矩阵与未证明的事情

完整套件覆盖缺失、过期和篡改token；membership撤销及伪造role；同tenant他人详情、跨tenant详情和列表范围；schema与16KiB；同键同载荷和变更载荷；非法状态与旧版本；付款事件重发；取消迟到支付；三个写连接争两件库存；创建、取消、支付提交前故障。每项都观察状态/记录，而非仅统计代码行。

这些测试证明本地SQLite与两个HTTP适配器的规定行为，没有证明生产OIDC、JWKS轮换、Redis失效、MQ投递、网关签名、真实退款、PostgreSQL行锁或负载容量。outbox待处理、refund_pending都是未完成外部副作用的真实状态。README的可选PG/Redis文件是后续集成材料，不能写进本次通过清单。

## 安全异常映射的真实实现

这段Filter接收已经回滚或尚未写入的异常。可公开AppError保留安全业务信息，框架校验异常统一结构，未知错误隐藏细节；它没有权限替数据库回滚。共享读取器抛AppError，parser分支仅保留适配其他中间件时的有限兼容。

```ts
// source: nest/app.ts
@Catch()
class ApiFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    let result;
    if (error instanceof AppError) result = publicError(error);
    else if (error instanceof HttpException) {
      const status = error.getStatus();
      result = { status, body: { error: { code: status === 422 ? 'VALIDATION' : status === 404 ? 'NOT_FOUND' : 'HTTP_ERROR', message: status === 422 ? 'Input validation failed' : status === 404 ? 'Route not found' : 'Request rejected' } } };
    } else {
      const parser = error as { type?: string; status?: number };
      if (parser?.type === 'entity.too.large') result = { status: 413, body: { error: { code: 'BODY_LIMIT', message: 'JSON body exceeds 16 KiB' } } };
      else if (parser?.type === 'entity.parse.failed') result = { status: 422, body: { error: { code: 'VALIDATION', message: 'Malformed JSON' } } };
      else result = publicError(error);
    }
    host.switchToHttp().getResponse<Response>().status(result.status).json(result.body);
  }
}
```

## 排查与练习

若Node通过Nest失败，先看失败位于Guard、DTO还是异常Filter，保留同一请求载荷比较；不要改变HTTP断言去迎合框架默认400/201。若出现500且客户端没有细节，按requestId去服务端排查；日志不包含token属于正确保护，不要为了调试整段打印请求头。若测试挂起，检查响应体是否消费、server/app与domain是否关闭。

练习增加一个UTF-8损坏正文或pageSize超限的HTTP反例，断言错误状态和库存不变；再补一个membership撤销后旧token请求403的场景。最终同时执行 `npm test` 与 `npm run check:lessons`，并手动走一次README中的受信付款和角色切换流程。只有入口、业务和可重复验收都清晰，才算完成本阶段。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [上一课](./04-Controller与Service事务边界.md)

