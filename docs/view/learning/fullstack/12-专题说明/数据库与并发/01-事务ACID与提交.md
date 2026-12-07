---
title: "事务 ACID 与提交：从原子写入到结果未知"
description: "结合 WAL、提交确认和库存扣减，明确 ACID、持久性与外部副作用的边界。"
track: "fullstack"
stage: "12-专题说明"
order: 1
date: 2026-12-07
sources:
  - https://www.postgresql.org/docs/current/tutorial-transactions.html
  - https://www.postgresql.org/docs/current/wal-intro.html
  - https://www.postgresql.org/docs/current/wal-async-commit.html
---

# 事务 ACID 与提交：从原子写入到结果未知

<MechanismDiagram id="fullstack-transaction-outcome" title="事务提交：成功事实与客户端确认分开" />

**读图：** 多个相关写入在同一事务与连接内执行，任一步明确失败时回滚。COMMIT 送达数据库并提交以后，确认响应仍可能在网络中丢失；客户端只看到超时，不能据此认定没有创建成功。重试应使用稳定业务键查询或重放原结果，而不是产生新的操作身份。持久性仍取决于数据库配置和故障假设，事务也不会自动包含外部 HTTP 副作用。

## 目标与前置

本专题解释 ACID 分别承诺什么，以及应用收到超时后为何仍可能不知道事务结果。前置是能写 `BEGIN`、`COMMIT`、`ROLLBACK`。WorkspaceHub 创建任务与审计需要一起保存，库存扣减与订单记录也类似；这两组例子都要求把业务事实放进同一个数据库事务，但数据库不能自动判断“业务设计合理”。

## 机制：四个性质与一条业务不变量

原子性指事务中的数据库变更一起提交或一起撤销；一致性要求事务前后满足已定义的不变量，部分规则由约束保护，部分需要正确程序与并发策略；隔离性规定并行事务之间允许观察到什么；持久性表示成功提交的变更在相应配置和故障模型下能够保存。不能把 ACID 的一致性理解成“所有副本永远同时更新”，也不能理解成所有业务错误都会被数据库识别。

PostgreSQL 使用 WAL 先写日志，为崩溃恢复提供基础。正常同步提交配置下，服务端在需要的提交日志达到持久化条件后才报告成功，不必等所有脏数据页逐一写回。持久性仍依赖存储正确兑现同步语义、备份与运行配置；异步提交会改变最近已确认事务的丢失窗口。是否等待同步备库还取决于复制与提交配置，不能把本机持久提交等同于任意备库已读到。

| 观察 | 能说明 | 不能说明 |
| --- | --- | --- |
| INSERT 返回一行 | 当前语句已完成 | 整个显式事务已提交 |
| COMMIT 成功返回 | 服务端报告事务提交 | 所有外部通知都完成 |
| 客户端提交时断线 | 结果未知，需要核实 | 一定回滚或一定成功 |
| 数据库回滚 | 本地事务变更撤销 | 已发送邮件或 Redis 写入撤销 |

## 可操作的库存原子性实验

下列 SQL 未执行，只在 `workspacehub_lab` 沙盒。初始化专属 schema，库存与订单使用同一数据库。

```sql
CREATE SCHEMA IF NOT EXISTS acid_lab;
CREATE TABLE acid_lab.inventory(
 sku text PRIMARY KEY,available integer NOT NULL CHECK(available>=0)
);
CREATE TABLE acid_lab.orders(
 request_key text PRIMARY KEY,sku text NOT NULL REFERENCES acid_lab.inventory(sku),
 quantity integer NOT NULL CHECK(quantity>0)
);
INSERT INTO acid_lab.inventory VALUES ('book',1);
BEGIN;
WITH taken AS (
 UPDATE acid_lab.inventory SET available=available-1
 WHERE sku='book' AND available>=1 RETURNING sku
)
INSERT INTO acid_lab.orders(request_key,sku,quantity)
SELECT 'order-A',sku,1 FROM taken RETURNING *;
COMMIT;
SELECT * FROM acid_lab.inventory;
SELECT * FROM acid_lab.orders;
```

预期首次得到订单一行、库存零。重复执行同样的扣减语句时，条件不满足，插入零行，应用应把它识别为库存不足，不能仍返回新订单成功。若事务中另一步失败，应回滚整组操作。把库存重置后再使用已存在的 request_key 测试唯一冲突，回滚后库存应恢复，证明不是先永久扣库存再写订单。

并发时，条件 `available>=1` 与扣减在同一更新语句中，数据库会协调同一行写入；后到者在默认隔离级别下等待后检查更新后的版本。单纯先 `SELECT` 数量、再无条件减一并不能等价替代它。`CHECK available>=0` 是最后防线，不能代替订单业务结果判断与幂等协议。

## 提交确认的失败时间线

设 T1 服务端写入并提交，T2 返回报文在网络中丢失，T3 客户端超时。此时客户端既不能说订单失败，也不能直接再扣一次库存。正确方向是用稳定请求键查询原订单或重试同一意图，利用唯一约束返回原结果。若断线发生在提交到达服务端之前，则事务可能回滚；客户端观察到的同一种超时对应两种不同事实，所以重试协议必须容纳未知结果。

发邮件、上传对象、入 Redis 队列不受 PostgreSQL 回滚控制。先做外部副作用再提交可能制造假成功，提交后直接外发又可能漏发。Outbox 可以让本地事实与发送意图一起保存，然后以可重试方式投递；它不承诺外部效果绝不重复，还需要消费者或外部接口的幂等支持。

提交时间还不等于页面读到新值的时间。浏览器可能使用旧缓存，读请求可能被发往有延迟的副本；这些是事务之外的读取路径。需要读己之写时，可以让写接口返回已经提交的新对象，后续关键读取路由到权威数据源，并把副本延迟与数据库持久提交分开观测。

## 练习与验收

分别测试成功提交、第二步约束失败、库存不足、重复请求四条路径，核对库存与订单而非只看异常文本。画出提交结果未知的时间线，标明哪一步可以查询确认，哪一步需要人工对账。验收记录真实事务结果、连接配置与故障方式，本文没有执行这些 SQL，也没有验证存储或备份的持久性。

## 官方参考

- [PostgreSQL 事务](https://www.postgresql.org/docs/current/tutorial-transactions.html)
- [WAL 介绍](https://www.postgresql.org/docs/current/wal-intro.html)
- [异步提交的持久性取舍](https://www.postgresql.org/docs/current/wal-async-commit.html)

[返回全栈课程](/view/learning/fullstack/)
