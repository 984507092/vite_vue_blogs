---
title: "Controller 与 Service：让事务停在业务边界内"
description: "在SaaS订单真实应用中解释Controller 与 Service，包含运行实验、失败路径和工程边界。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 4
date: 2026-12-07
sources:
  - https://docs.nestjs.com/controllers
  - https://docs.nestjs.com/providers
  - https://nodejs.org/docs/latest-v24.x/api/sqlite.html
---

# Controller 与 Service：让事务停在业务边界内

<MechanismDiagram id="saas-nest-dependency-ownership" title="Nest容器与共享领域的对象图" />

**读图：** Module注册Controller、Service、全局Guard和value provider。左列箭头向下表示Controller依赖Service，Service通过DOMAIN令牌取得共享领域，领域持有SQLite连接；右侧Guard通过注入获得SECRET及同一DOMAIN。图中的箭头描述依赖，不代表HTTP请求先执行Controller。数据库由启动代码创建并在关闭应用后释放，当前用户始终作为方法参数传递。

本课目标是划分HTTP适配与业务提交责任，按实际状态机完成创建、付款、发货、收货，并认识不能把外部网络调用包进本地事务。前置是全局Guard与DTO。源码是 `nest/app.ts` 的OrdersController/OrdersService和 `shared/domain.cjs`。这里Service很薄，因为Node与Nest复用领域；薄并非没有业务，而是业务已经位于框架独立的共享模块。

## Controller翻译协议，Service编排用例

Controller拿到Req中的已验证principal、Body中的DTO、Param中的id和Headers中的幂等键，再调用Service。创建通过Res passthrough显式设置首次201或重放200，三条命令显式HttpCode(200)，避免Nest把所有POST都当201。返回data envelope与Node一致。Controller没有直接SQL，也没有根据前端传来的status分支，因此同一业务在命令行或另一HTTP框架中仍可调用。

Service将输入传给domain.create/list/get/command。共享领域掌握权限重查、资源范围、版本、状态、计价和事务；调用者只可能拿到提交后的结果或错误。若Controller先扣库存、Service再创建订单，事务边界就跨了两个控制点，很难保证一起回滚。当前事务内部是同步函数，返回即表示COMMIT已完成；响应再丢失也不能推断事务失败，必须用原幂等键重试。

创建输入items只含skuId与quantity；unitPriceMinor、subtotalMinor、totalMinor由服务器读取商品表计算。整数单位是分，数量与总额经过安全整数检查。本项目只有CNY-like固定两位最小单位fixture，没有币种、汇率、税费和折扣引擎。金额字段命名包含Minor是为了避免把19.90元与1990分混用，而不是让浮点计算自然变精确。

## 付款不是普通用户命令

买家可以创建与取消待付款订单，不能声称自己已支付。项目没有 `/paid` 公共路由。README提供的pay:fixture是拥有本机数据库写权限的开发者直接调用受信适配器，模拟已验证的支付通知。真实网关接入还需签名、事件来源、商户、币种、金额及重放校验；本地代码未与任何支付系统联调。

支付事件进入领域后，先按eventId核对原载荷，再按paymentId与订单关联去重。同一笔支付用新事件ID重发不增加版本、不重复写OrderPaid事件；同一eventId改变金额或把paymentId挪到其他订单则409。取消后收到成功支付保留cancelled并进入refund_pending，发布补偿意图；没有退款执行器，不能向用户展示“已经退款”。

## 完整实验：从订单到完成

先 `npm run build`，将JS块保存为 `lesson.cjs` 后执行。为了集中讲事务，本例直接通过domain调用业务；上一课和下一课使用真实HTTP验证相同链路。所有输入与输出字段都是运行代码中的实际协议。

```js
const { createDomain } = require('./shared/domain.cjs');
const domain = createDomain(':memory:');
const buyer = domain.resolvePrincipal('buyer-a', 'tenant-a');
const warehouse = domain.resolvePrincipal('warehouse-a', 'tenant-a');
try {
  const order = domain.create(buyer, { items: [{ skuId: 'sku-1', quantity: 1 }] }, 'service-flow');
  console.log(order.status, order.version, order.totalMinor, order.buyerId);
  const paid = domain.applyPayment({
    tenantId: 'tenant-a', orderId: order.id,
    paymentId: 'payment-1', eventId: 'event-1', amount: 1990
  });
  const shipped = domain.command(warehouse, order.id, 'ship', paid.version);
  const completed = domain.command(buyer, order.id, 'receive', shipped.version);
  console.log(paid.status, shipped.status, completed.status, completed.version);
  console.log('outbox:', domain.inspect('tenant-a').outbox.map(row => row.type).join(','));
} finally { domain.close(); }
```

第一行 `pending_payment 1 1990 buyer-a`；第二行 `paid shipped completed 4`；最后包含OrderCreated、OrderPaid、OrderShipped、OrderCompleted。outbox记录与每次状态更新同事务，所以不会出现成功状态没有对应事件意图。这里没有消费者发出真实邮件或物流单，记录意图与完成外部副作用是两回事。

## 版本冲突应该怎样恢复

客户端在界面读取version=2，之后另一个合法操作者已发货为3，旧请求再发ship expectedVersion=2应该409。处理方式是重新读取、显示当前状态、让用户确认后续动作，不能盲目把expectedVersion改3再次发ship。因为最新状态已经shipped，业务意图“发货”可能已经完成。版本避免丢失更新，状态机避免同类动作重复或非法跳转，两者必须共同存在。

取消也有同样问题：只允许pending_payment，成功释放库存一次。已付款订单取消返回409，是本例明确简化边界；真实售后退款要有独立用例，不能为了方便把from列表加上paid就直接补库存，物理库存与资金补偿还有更多条件。命令接口应反映业务政策，而不是暴露任意数据库字段修改能力。

## 路由与返回状态的真实实现

以下是完整订单Controller摘录。Res的passthrough只用于设置创建/重放状态，仍把对象交给Nest序列化，不手工end响应；三条命令固定200。每条路由只提取输入和调用Service，没有公开付款或任意status写入。

```ts
// source: nest/app.ts
@Controller('api/v1/orders')
class OrdersController {
  constructor(private readonly service: OrdersService) {}
  @Get() @Permission('orders:read')
  list(@Req() req: ScopedRequest) { return { data: this.service.list(req.principal, req.query) }; }
  @Post() @Permission('orders:create')
  create(@Req() req: ScopedRequest, @Body() body: CreateOrderDto, @Res({ passthrough: true }) response: Response, @Headers('idempotency-key') key?: string) {
    const result = this.service.create(req.principal, body, key);
    response.status(result.replayed ? 200 : 201);
    return { data: result.order };
  }
  @Get(':id') @Permission('orders:read')
  get(@Req() req: ScopedRequest, @Param('id') id: string) { return { data: this.service.get(req.principal, id) }; }
  @Post(':id/cancel') @HttpCode(200) @Permission('orders:cancel')
  cancel(@Req() req: ScopedRequest, @Param('id') id: string, @Body() body: CommandDto) { return { data: this.service.command(req.principal, id, 'cancel', body) }; }
  @Post(':id/ship') @HttpCode(200) @Permission('orders:ship')
  ship(@Req() req: ScopedRequest, @Param('id') id: string, @Body() body: CommandDto) { return { data: this.service.command(req.principal, id, 'ship', body) }; }
  @Post(':id/receive') @HttpCode(200) @Permission('orders:receive')
  receive(@Req() req: ScopedRequest, @Param('id') id: string, @Body() body: CommandDto) { return { data: this.service.command(req.principal, id, 'receive', body) }; }
}
```

## 调试与练习

发现库存减少但创建失败时，先确认是否同一事务、错误是否发生在COMMIT之后；网络断开只能证明响应未知。发现事件重复时，检查是否是不同合法业务版本，或支付id未去重；不要简单按orderId删除所有历史事件。运行 `node --test --test-concurrency=1 test/domain.test.cjs` 可分别查看创建、取消、支付的回滚测试。

练习构造两条同version的发货请求，期望第一条成功、后续因版本或状态409，事件只增加一次。再模拟取消后迟到支付，确认库存已释放、订单没有复活、refund_pending待办保留。写出若要接真实MQ应在哪个事务之外投递、消费者如何去重，并明确当前实验没有声称该集成已完成。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [上一课](./03-全局Guard与路由权限.md) · [下一课](./05-异常映射与真实HTTP测试.md)

