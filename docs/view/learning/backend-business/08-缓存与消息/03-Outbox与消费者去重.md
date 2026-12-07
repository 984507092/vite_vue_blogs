---
title: Outbox与消费者去重
description: 用业务同事务事件、发布确认和inbox处理至少一次投递。
track: backend-business
stage: 08-缓存与消息
order: 3
---

# Outbox与消费者去重

<MechanismDiagram id="saas-outbox-inbox" title="Outbox与inbox：两次本地提交之间允许重复" />

**读图：** 左列从业务与Outbox同事务提交，到发布者核对目标路由、处理mandatory return并等待broker confirm。只有确认成功且无路由失败才标已投递；单独confirm可能也确认未路由消息。确认后崩溃会重发，所以右列消费者在同一事务里写inbox和业务效果，提交后才ack。外部邮件或支付不属于消费事务，需要下游幂等或新Outbox。

前置：[什么时候需要MQ](./02-什么时候需要消息队列.md)。Outbox是一张与业务修改同事务写入的待投递事件表。它解决业务提交与事件创建的原子性，不保证消息只出现一次。

## 生产者的原子边界

```sql
BEGIN;
UPDATE orders SET status='paid',version=version+1
WHERE tenant_id=$1 AND id=$2 AND status='pending_payment';
-- 必须检查更新成功，并完成预留消费
INSERT INTO outbox(id,tenant_id,order_id,aggregate_version,event_type,payload)
VALUES($3,$1,$2,$4,'OrderPaid',$5::jsonb);
COMMIT;
```

写入事件包含稳定eventId、tenantId、orderId、aggregateVersion、eventType、schemaVersion和最小必要payload。不要放access token或完整个人资料。消费者不能仅信消息tenant而绕过其自己的资源校验。

## Publisher工作流

1. 以短事务claim待发送事件。多worker可以使用`FOR UPDATE SKIP LOCKED`选择候选，并记录有限lease。
2. 提交claim事务后向明确的exchange/routing key发布，预先声明或核对所需耐久队列和绑定。RabbitMQ用mandatory或等价机制检测无法路由，处理basic.return，同时等待publisher confirm并设置网络超时。
3. 只有confirm成功且确认没有mandatory return/路由失败时，才记录published_at；无法路由、nack、超时或lease过期都保留事件，以同eventId重试或告警。

如果confirm成功后进程在第3步前崩溃，消息会重复。这是正常必须处理的分支。`SKIP LOCKED`适合队列claim，可能跳过被锁行，不应拿它替代普通业务查询的一致快照。

## 消费者的本地原子边界

```sql
BEGIN;
INSERT INTO consumer_inbox(consumer_name,event_id,tenant_id)
VALUES($1,$2,$3) ON CONFLICT DO NOTHING
RETURNING event_id;
-- 没有返回行表示已处理：本次不重复副作用
-- 有返回行时：执行本地业务写入
COMMIT;
-- COMMIT成功后ack
```

inbox与本地业务必须处于同一数据库事务。先记inbox再另一次提交业务，崩溃会导致“标记已处理但实际没处理”。邮件和外部支付不属于该数据库，需下游幂等键、额外Outbox或可查询attempt；inbox本身不能让外部副作用原子化。

## 确认不是同一件事

Publisher confirm表示broker对发布的接受责任；consumer ack表示该消费者已经处理完。二者互不替代。RabbitMQ没有路由到任何队列的发布也可能收到basic.ack，mandatory消息的basic.return会先到；所以只看confirm成功可能把没有进入目标队列的事件永久标记成功。必须把return与confirm关联到同一次发布，核对目标拓扑。持久化消息、耐久队列和适当的broker配置也需共同设置，不能只在代码里调用ack就宣称不丢消息。

## 验收

分别在提交前、发布前、confirm后、消费提交后ack前注入崩溃，验证事件不丢、业务不重复。参考[Transactional Outbox模式](https://microservices.io/patterns/data/transactional-outbox.html)和[RabbitMQ确认](https://www.rabbitmq.com/docs/confirms)。基础示例只验证Outbox与业务同事务，真实发布worker和broker的四个崩溃点属于后续集成验收。
