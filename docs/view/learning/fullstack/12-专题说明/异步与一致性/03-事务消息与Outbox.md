---
title: "事务消息与 Outbox：把跨系统一致性拆成可恢复步骤"
description: "深入分析本地事务、消息投递、租约领取、Inbox 与事件顺序的完整边界。"
track: "fullstack"
stage: "12-专题说明"
order: 3
date: 2026-12-07
sources:
  - https://www.postgresql.org/docs/current/tutorial-transactions.html
  - https://www.postgresql.org/docs/current/sql-select.html
  - https://redis.io/docs/latest/develop/using-commands/transactions/
  - https://docs.bullmq.io/guide/jobs/job-ids
---

# 事务消息与 Outbox：把跨系统一致性拆成可恢复步骤

<MechanismDiagram id="fullstack-outbox-relay" title="Outbox：本地提交与远程投递之间的恢复点" />

**读图：** 同一数据库事务保存业务变更与 Outbox 事件，提交后投递器在短事务中领取并记录领取代次或租约，再离开事务执行远程发送。发送成功后只由仍持有有效领取身份的执行者确认已发送。若发送成功后进程崩溃，重领可能再次发送，因此消费者仍需持久幂等。Outbox 修复的是本地事实与待发送事实的原子性，不提供全链路恰好一次。

## 目标与前置

学完能说明“本地事务加消息”的准确保证，并设计不长期占用数据库事务的投递器。前置是掌握数据库事务、队列与幂等。WorkspaceHub 保存文档新修订后，需要更新搜索索引、通知协作者并刷新统计；这些系统不共用一次 PostgreSQL COMMIT，必须把每一步的事实和重试条件写清楚。

## 机制：事务消息不是一个跨产品通用开关

数据库本地事务保护同库写入；Redis `MULTI/EXEC` 原子执行 Redis 命令组，执行期某命令报错也没有关系数据库式自动回滚；队列的原子入队操作只在队列自己的范围内。某些消息产品提供带事务状态回查的协议，需要按具体产品实现，不能把任何 `queue.add` 都叫事务消息。

Outbox 把业务数据与待发事件放在同一本地事务。投递器负责至少可重试地发送，消费者用 Inbox 或领域唯一键去重。端到端变成几个明确边界：本地事实提交、消息送出、消费效果提交、队列确认。每个边界间都可能重复，需要可观察和可重放。

| 边界 | 原子记录 | 崩溃后恢复 |
| --- | --- | --- |
| 业务提交 | 文档修订与 Outbox | 事件仍在，可继续投递 |
| 事件领取 | token、租约与尝试数 | 租约到期可重领 |
| 消费提交 | Inbox 与业务投影 | 重投返回已有效果 |
| 外部通知 | 外部幂等键或查询凭证 | 查询、补发或人工对账 |

## 可操作的短事务领取示例

以下 SQL 未执行，只在 `workspacehub_lab` 初始化。字段为本专题最小子集，真实事件还应有类型、载荷版本和保留策略。

```sql
CREATE SCHEMA IF NOT EXISTS event_tx_lab;
CREATE TABLE event_tx_lab.documents(id bigint PRIMARY KEY,revision integer NOT NULL);
CREATE TABLE event_tx_lab.outbox(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 document_id bigint NOT NULL,revision integer NOT NULL,payload jsonb NOT NULL,
 sent_at timestamptz,claim_token uuid,lease_until timestamptz,
 attempts integer NOT NULL DEFAULT 0,
 UNIQUE(document_id,revision)
);
BEGIN;
INSERT INTO event_tx_lab.documents VALUES(7,1);
INSERT INTO event_tx_lab.outbox(document_id,revision,payload)
VALUES(7,1,'{"documentId":"7","revision":1}');
COMMIT;
-- 投递器用短事务领取，返回 token 后立即提交。
BEGIN;
WITH candidate AS (
 SELECT id FROM event_tx_lab.outbox
 WHERE sent_at IS NULL AND (lease_until IS NULL OR lease_until<=now())
 ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1
)
UPDATE event_tx_lab.outbox o
SET claim_token=gen_random_uuid(),lease_until=now()+interval '30 seconds',
 attempts=attempts+1
FROM candidate c WHERE o.id=c.id
RETURNING o.id,o.payload,o.claim_token;
COMMIT;
```

拿到返回值后在事务外入队，使用稳定事件标识作 jobId。成功后再发参数化更新：`UPDATE ... SET sent_at=now(),lease_until=NULL WHERE id=$1 AND claim_token=$2 AND sent_at IS NULL`。不要把最后生成的 token 写死在程序里。零行表示事件可能已被其他领取者接手或完成，应重新读取状态，不盲目覆盖。

预期甲领取后提交，乙在三十秒租约有效期内领不到同一事件。甲崩溃后等租约到期，乙可获得新 token。甲若迟到提交完成标记，旧 token 不再匹配，无法覆盖乙的领取状态。这个条件保护本地标记，不会撤销甲已经发送的消息，所以消费者仍必须容忍重复。

## 失败时间线、顺序与载荷

若发送成功但标记失败，事件会重发；若先标记已发再真正发送，崩溃会漏发，因此不能交换顺序。若发送耗时超过租约，可使用有界续租或调整领取策略，但续租失败不证明旧请求已经停止。需要把“租约到期可接手”和“旧执行者可能仍活着”同时纳入设计。

`SKIP LOCKED` 便于并行领取，但可能先投递修订二再投递修订一；队列 FIFO 也未必覆盖多生产者、多消费者与重试路径。消费者若维护最新投影，可只接受更大修订；若每个事件都必须按序产生效果，则需要聚合内序号、缺口检测与串行通道。数据库 identity 的增长也不是所有事务提交顺序的可靠替代。

载荷保存快照能忠实重放当时意图，却增加隐私与版本兼容成本；只存标识再读最新状态，适合“把索引追到最新”的命令，不一定适合“发送当时已批准的内容”。应明确这是领域事件、刷新命令还是任务请求，不让消费者猜测。

## 一致性协议需要对账出口

Outbox 已标记发送只能说明投递器按协议完成，不说明所有订阅者已经应用。若产品需要显示索引就绪，应由消费者保存修订结果，再由任务状态或投影状态反映，而不是直接拿 sent_at 当处理完成。可定期比较文档目标修订和索引已完成修订，补建缺失工作。

对账修复必须复用原业务语义与稳定标识，避免每次巡检都生成一个新的重复通知。告警同时关注未发送年龄、消费落后量与永久失败数，才能区分消息没有发出、已经发出但未处理和处理结果无法发布。

## 练习与验收

实现甲领取、租约过期、乙接手、甲迟到四步，证明旧 token 无法修改新状态；再证明重复投递仍可能存在。给消费者增加 Inbox，模拟修订乱序与缺口。验收包含数据库与队列的对应事件、最老未发年龄、重复率和恢复记录；本文未执行跨系统事务实验。

## 官方参考

- [PostgreSQL 本地事务](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- [SKIP LOCKED 工作领取](https://www.postgresql.org/docs/current/sql-select.html)
- [Redis 事务范围](https://redis.io/docs/latest/develop/using-commands/transactions/)
- [BullMQ 作业编号与去重边界](https://docs.bullmq.io/guide/jobs/job-ids)

[返回全栈课程](/view/learning/fullstack/)
