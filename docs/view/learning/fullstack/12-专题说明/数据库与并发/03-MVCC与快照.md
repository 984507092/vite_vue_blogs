---
title: "MVCC 与快照：读者为什么能看到不同版本"
description: "从行版本、可见性与 Vacuum 理解并发读取、长事务和数据库膨胀。"
track: "fullstack"
stage: "12-专题说明"
order: 3
date: 2026-12-07
sources:
  - https://www.postgresql.org/docs/current/mvcc-intro.html
  - https://www.postgresql.org/docs/current/transaction-iso.html
  - https://www.postgresql.org/docs/current/routine-vacuuming.html
---

# MVCC 与快照：读者为什么能看到不同版本

<MechanismDiagram id="fullstack-mvcc-snapshots" title="MVCC：版本与快照决定可见结果" />

**读图：** 更新产生新行版本，读者按自己的快照判断哪些事务结果可见。Read Committed 通常每条语句取得新快照；Repeatable Read 在事务中的首次相应查询确定稳定快照，所以同一时刻两个读者可以看到不同版本。VACUUM 需要等旧版本不再可能被仍有效的快照需要时才能回收相应空间；长事务可延长保留，MVCC 也不意味着写写冲突和锁等待消失。

## 目标与前置

本专题解释 PostgreSQL 如何让普通读取与写入并行，以及长时间打开事务为什么会影响旧版本回收。前置是了解事务和隔离级别。WorkspaceHub 中有人修改任务时，其他人不必等待写入结束才打开列表；数据库可以给不同读者展示符合各自快照的版本，而不是让所有人只读一份正在原地改写的数据。

## 机制：快照决定版本可见性

MVCC 是多版本并发控制。更新通常生成新的元组版本，旧版本在仍可能被快照需要时保留；快照依据事务提交与进行状态决定哪个版本可见。它不是复制整张表的文件，也不是给每个事务克隆一个数据库。事务能看到自己的写入，还可能与锁、约束等机制交互，不能把整个系统简化成“只看开始时间之前的数据”。

Read Committed 的普通语句各有快照，Repeatable Read 的普通查询使用稳定事务快照。快照主要回答“读者看见哪个已存在的版本”，锁回答“哪些修改或锁定需要协调”。普通 SELECT 通常不因行级写锁而等待，但仍会取得表级访问锁，某些 DDL 的强锁可以阻塞它。MVCC 因此不是完全无锁，也不保证没有死锁。

| 现象 | MVCC 解释 | 容易误解之处 |
| --- | --- | --- |
| 甲还看旧标题，乙已读新标题 | 两个快照选了不同版本 | 不是数据库保存错误 |
| 更新后表文件没立即变小 | 旧版本等待回收与复用 | 删除不是即时物理擦除 |
| Index Only Scan 仍有 Heap Fetches | 还要确认可见性 | 索引含字段不等于永远免堆访问 |
| 长事务影响清理 | 旧快照可能仍需旧版本 | 空闲不等于没有资源影响 |

## 可操作双会话实验与预期

以下 SQL 未执行，仅在 `workspacehub_lab` 初始化。本例用少量行观察可见性，不用它测量膨胀量。

```sql
CREATE SCHEMA IF NOT EXISTS mvcc_lab;
CREATE TABLE mvcc_lab.tasks(id integer PRIMARY KEY,title text NOT NULL);
INSERT INTO mvcc_lab.tasks VALUES (1,'版本一');
```

会话甲先执行并暂停，确保在乙更新前实际发出 SELECT 建立快照。

```sql
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT id,title,xmin,xmax,ctid FROM mvcc_lab.tasks WHERE id=1;
```

会话乙在自动提交模式执行：

```sql
UPDATE mvcc_lab.tasks SET title='版本二' WHERE id=1;
SELECT id,title,xmin,xmax,ctid FROM mvcc_lab.tasks WHERE id=1;
```

再让甲执行相同 SELECT，预期仍读到版本一；甲 `COMMIT` 后重新查询，预期读到版本二。`xmin`、`xmax` 和 `ctid` 是辅助观察的系统列，其具体值由运行环境决定，不能把 `xmax` 非零简单解释成“该行必定已删除”，也不能把 `ctid` 当业务主键，它会因更新和存储操作变化。

在乙中执行 `VACUUM mvcc_lab.tasks`，注意普通 VACUUM 不能放在显式事务块内。甲旧快照仍存活时，数据库必须保留其可能需要的版本；甲提交后后续清理才可能回收这些旧版本的空间。普通 VACUUM 主要让空间可复用，通常不把整个文件立即收缩给操作系统；`VACUUM FULL` 会重写并需要很强的锁，不是日常随手执行的清理按钮。

## 取舍：长事务、维护与监控

一个查询执行很快，但执行后忘记提交，连接显示 idle in transaction，仍可能保留快照或锁。管理界面打开详情就一直持有事务等待用户点击保存，会让数据库承担人的思考时间。应缩短事务，必要时用版本号处理编辑冲突，配合合适的空闲事务超时和异常关闭逻辑。

Autovacuum 帮助回收死元组、更新可见性信息并处理事务编号维护，它不能安全删除仍被活动快照需要的版本。复制槽、长查询和维护配置也可能影响保留；看到表膨胀要结合 `pg_stat_activity`、表统计、复制状态调查，不能只机械提高清理频率。统计是近似与延迟更新的观测，不应承诺一次小实验立刻显示精确死行数。

索引也可能引用多个行版本，需要清理。某些更新可利用 HOT 减少索引维护，但有前提条件；频繁改动被索引列或宽大 JSONB 仍会增加写放大。建模时把高频状态与巨大内容合理分开，往往比后期堆更多索引更有价值。

## 练习与验收

记录甲乙首次查询、乙更新、甲再次查询和甲提交后的四次标题与可见版本。另开一个事务保持空闲，使用 `pg_stat_activity` 查出它，再正常回滚关闭。验收重点是快照与生命周期的解释，不要求在小表中制造可量化膨胀，更不能在真实业务库执行重写清理。

## 官方参考

- [PostgreSQL MVCC 概览](https://www.postgresql.org/docs/current/mvcc-intro.html)
- [隔离级别与快照](https://www.postgresql.org/docs/current/transaction-iso.html)
- [日常 Vacuum 维护](https://www.postgresql.org/docs/current/routine-vacuuming.html)

[返回全栈课程](/view/learning/fullstack/)
