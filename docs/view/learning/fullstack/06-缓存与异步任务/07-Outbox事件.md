---
title: "Outbox 事件：让业务事实与待发通知一起保存"
description: "在 PostgreSQL 事务中记录待投递事件，用可重试投递器桥接 Redis 队列。"
track: "fullstack"
stage: "06-缓存与异步任务"
order: 7
date: 2026-12-07
sources:
  - https://www.postgresql.org/docs/current/tutorial-transactions.html
  - https://www.postgresql.org/docs/current/sql-select.html
  - https://docs.bullmq.io/guide/jobs/job-ids
---

# Outbox 事件：让业务事实与待发通知一起保存

<MechanismDiagram id="fullstack-outbox-relay" title="Outbox：本地提交与远程投递之间的恢复点" />

**读图：** 同一数据库事务保存业务变更与 Outbox 事件，提交后投递器在短事务中领取并记录领取代次或租约，再离开事务执行远程发送。发送成功后只由仍持有有效领取身份的执行者确认已发送。若发送成功后进程崩溃，重领可能再次发送，因此消费者仍需持久幂等。Outbox 修复的是本地事实与待发送事实的原子性，不提供全链路恰好一次。

## 目标与前置

学完能解释数据库与队列双写的故障窗口，并为 WorkspaceHub 文档索引设计最小 Outbox。前置是理解事务、队列和幂等。用户上传文档后，数据库要保留文档记录，后台还要收到索引任务；这两件事分属 PostgreSQL 与 Redis，直接连续调用并不能保证一起成功。

## 机制：先提交可恢复的投递意图

Outbox 在业务数据库里新增待发事件表。创建文档与写事件使用同一事务，所以要么二者同时存在，要么都不存在。事务提交后，独立投递器读取未发送事件，投递到队列，再标记已发送。它把“数据库提交后进程崩溃导致工作意图丢失”改为“数据库里仍能找到未发送事件并补发”。

| 故障时刻 | 没有 Outbox | 使用 Outbox |
| --- | --- | --- |
| 数据库提交前 | 可能队列先消费到不存在的数据 | 事件尚不可见，不投递 |
| 提交后、入队前 | 可能永远漏任务 | 未发事件可继续扫描 |
| 入队后、标记前 | 业务进程无法确认 | 投递器可能重复发送 |
| 消费写库后、确认前 | 可能重复执行 | 仍需要消费幂等 |

Outbox 解决本地事务与发送意图的一致性，不消灭重复投递，也不让消息系统参与本地数据库提交。事件编号、业务聚合标识和修订号都应稳定；队列中的同 `jobId` 去重只是额外保护，保留期结束后仍可能再入队。

## 可操作示例与预期

下列 SQL 未执行，只在 `workspacehub_lab` 创建专属教学表。事件标识为固定演示值，实际由服务端生成稳定唯一值。

```sql
CREATE SCHEMA IF NOT EXISTS outbox_intro_lab;
CREATE TABLE outbox_intro_lab.documents(
  id bigint PRIMARY KEY,workspace_id bigint NOT NULL,revision integer NOT NULL
);
CREATE TABLE outbox_intro_lab.events(
  id text PRIMARY KEY,event_type text NOT NULL,payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,attempts integer NOT NULL DEFAULT 0
);
BEGIN;
INSERT INTO outbox_intro_lab.documents VALUES (7,10,1);
INSERT INTO outbox_intro_lab.events(id,event_type,payload)
VALUES ('event-doc-7-r1','document.index.requested',
 '{"documentId":"7","workspaceId":"10","revision":1}');
COMMIT;
SELECT id,event_type,payload FROM outbox_intro_lab.events
WHERE sent_at IS NULL ORDER BY created_at,id;
```

投递器的最小流程如下。它假设 `pool` 与 BullMQ `queue` 已初始化；只适合教学的小批量，持锁跨越队列调用的取舍在后面说明。

```ts
const client = await pool.connect()
let destroyed=false
try {
  await client.query('BEGIN')
  const rows = await client.query(
    `SELECT id,payload FROM outbox_intro_lab.events
     WHERE sent_at IS NULL ORDER BY created_at,id
     FOR UPDATE SKIP LOCKED LIMIT 1`,
  )
  if (rows.rows[0]) {
    const event=rows.rows[0]
    await queue.add('index-document',event.payload,{ jobId:event.id })
    await client.query(
      `UPDATE outbox_intro_lab.events
       SET sent_at=now(),attempts=attempts+1 WHERE id=$1`,[event.id],
    )
  }
  await client.query('COMMIT')
} catch (error) {
  try { await client.query('ROLLBACK') }
  catch { destroyed=true;client.release(true) }
  throw error
} finally { if (!destroyed) client.release() }
```

预期一个事件入队后标记 `sent_at`。若在 `queue.add` 成功后、数据库提交前终止进程，行锁随事务结束释放，事件仍未标记，下次投递器会再次尝试。示例在回滚本身失败时销毁连接，避免把可疑会话重新放回池中；完整服务还应记录该异常。

## 取舍与失败场景

`SKIP LOCKED` 让多个投递器跳过彼此正处理的行，适合领取工作，但不是普通业务查询的一致视图。跳过较早事件可能让较晚事件先发，不能因此承诺每个文档严格有序。消费者可以基于修订号拒绝旧事件，或者对同一聚合安排顺序通道。

示例在数据库事务里等待 Redis，容易延长行锁与连接占用。较大规模可先在短事务中记录 claim token 与租约，再在事务外发送，最后带 token 条件更新状态；租约过期后允许重领，同时需要旧持有者防护。不要为了缩短事务就直接把“正在发送”永久写死，否则投递器崩溃会留下无法恢复的事件。

事件载荷可保存必要快照，也可仅保存标识与修订。前者便于重放却有敏感数据与体积成本，后者读取最新对象时可能已经删除或更新，必须定义语义。监控应关注最老未发事件年龄，而不只看总数；积压的旧任务可能比许多刚产生的事件更值得告警。

## 事件积压的运维闭环

投递器应区分临时连接错误与永久载荷错误。临时错误安排有上限的退避，永久错误进入可检索的失败区，保留事件标识、载荷版本与脱敏原因。成功事件也不能立即无条件删除；保留期要覆盖排查、对账和可能重放的时间范围。

消费者部署新版本后可能不再理解旧载荷，因此事件需要独立版本，解析旧格式的兼容期不能仅按前端缓存寿命计算。恢复投递前先对少量旧事件验证，再有界地处理积压。删除业务对象时同时定义待发事件如何处理，避免后台把已经取消的文档再次索引。

## 练习与验收

分别在数据库提交前、入队前、入队后标记前注入失败，证明没有丢失工作意图，并观察重复入队。给消费者增加“文档加修订”唯一结果，证明重复发送不重复处理。验收需要 Outbox 行、队列项和业务结果三端证据，本文未执行真实投递。

## 官方参考

- [PostgreSQL 本地事务](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- [SELECT 锁定与 SKIP LOCKED](https://www.postgresql.org/docs/current/sql-select.html)
- [BullMQ 作业编号](https://docs.bullmq.io/guide/jobs/job-ids)

[返回全栈课程](/view/learning/fullstack/)
