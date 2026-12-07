---
title: "异步与一致性专题"
description: "从消息确认到 Outbox 与租约，分析重复、乱序、超时和迟到执行者。"
track: "fullstack"
stage: "12-专题说明"
order: 0
date: 2026-12-07
sources:
  - https://redis.io/docs/latest/develop/data-types/streams/
  - https://docs.bullmq.io/guide/introduction
---

# 异步与一致性专题

先完成[缓存与异步任务](../../06-缓存与异步任务/index.md)，并理解[数据库事务](../../05-数据库与数据建模/07-事务入门.md)。

从消息确认到 Outbox 与租约，分析重复、乱序、超时和迟到执行者。

## 学习顺序与前置

按顺序学习；专题也可独立阅读，每页都重新交代前置和实验初始化。主项目为 Vue3、TypeScript、Node 与 PostgreSQL 的团队知识任务台 WorkspaceHub；订单库存仅用来说明并发不变量。

| 顺序 | 独立知识点 | 学习目标 |
| --- | --- | --- |
| 1 | [队列确认与至少一次投递：为何成功处理还会重来](./01-队列确认与至少一次投递.md) | 用 Redis Streams 与数据库 Inbox 演示确认窗口、重领与一次业务效果。 |
| 2 | [重试退避与死信：为恢复设置终点和人工入口](./02-重试退避与死信.md) | 设计总尝试预算、全抖动退避、失败保留与受控重驱动，避免重试风暴。 |
| 3 | [事务消息与 Outbox：把跨系统一致性拆成可恢复步骤](./03-事务消息与Outbox.md) | 深入分析本地事务、消息投递、租约领取、Inbox 与事件顺序的完整边界。 |
| 4 | [分布式锁与租约：拥有锁不等于旧执行者停止](./04-分布式锁与租约.md) | 从 Redis NX PX 到安全释放与 fencing，分析暂停、过期、续租和故障切换。 |

## 实验与验收边界

所有 SQL 仅面向独立 `workspacehub_lab` 沙盒，Redis 与 BullMQ 也使用专用教学实例和课程前缀。先核对连接身份再执行，不删除或覆盖原有数据库。各页给出的是可操作步骤与预期观察，本文档未替读者运行数据库、队列或浏览器实验。

双会话实验必须按甲乙顺序执行，结束时提交或回滚；不要把整篇代码一次性粘贴。验收保存实际行数、错误码、执行计划或故障时间线，不用脚本存在代替通过证据。

## 官方参考

- [官方资料 1](https://redis.io/docs/latest/develop/data-types/streams/)
- [官方资料 2](https://docs.bullmq.io/guide/introduction)

[返回全栈课程](/view/learning/fullstack/)
