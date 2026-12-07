---
title: "SQL 增删改查：从一行任务到安全写入"
description: "学习条件、排序、参数化与 RETURNING，避免越权更新和字符串拼接。"
track: "fullstack"
stage: "05-数据库与数据建模"
order: 5
date: 2026-12-07
sources:
  - https://www.postgresql.org/docs/current/dml.html
  - https://www.postgresql.org/docs/current/queries.html
  - https://node-postgres.com/features/queries
---

# SQL 增删改查：从一行任务到安全写入

## 目标与前置

学完能独立创建任务、读取分页、修改状态和删除指定记录，并解释 SQL 与 Node 参数之间的边界。前置是会连接课程沙盒并理解主键。增删改查不是四个关键字的记忆题：每次操作都要回答作用于谁、允许多少行、返回什么、失败怎样识别。WorkspaceHub 中空间范围尤其要进入查询条件，不能只在 Vue 页面隐藏其他空间的任务。

## 机制：集合操作与确定性结果

SQL 通常作用于满足条件的一组行。`UPDATE` 没有 `WHERE` 会修改整张表；查询没有 `ORDER BY` 就没有稳定顺序，即使小数据多次看起来一样。分页排序要补一个唯一键处理相同时间，例如 `created_at DESC, id DESC`。`LIMIT` 只控制返回数量，不替代授权条件，也不自动减少所有上游计算。

| 操作 | 建议返回 | 需要检查 |
| --- | --- | --- |
| INSERT | 新记录标识与服务端默认值 | 唯一、外键、输入约束 |
| SELECT | 明确列与稳定排序 | 空结果、租户范围、分页边界 |
| UPDATE | 修改后的行 | 影响行数、允许的状态转换 |
| DELETE | 被删除的标识 | 引用关系、软删除与恢复策略 |

`RETURNING` 从同一条写语句直接取结果，避免写完后再发一次可能被并发影响的查询。`ON CONFLICT` 用于明确的唯一冲突处理，不意味着所有失败都变成成功。读写均应列出需要的字段，减少结构变化对接口的意外影响。

## 可操作示例与预期

下列 SQL 未执行，仅在 `workspacehub_lab` 中按顺序运行。本篇独立初始化，不依赖前文表。

```sql
CREATE SCHEMA IF NOT EXISTS crud_lab;
CREATE TABLE crud_lab.tasks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id bigint NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo','doing','done')),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO crud_lab.tasks(workspace_id,title)
VALUES (10,'整理接口说明'),(10,'补充异常流程'),(20,'私有空间任务')
RETURNING id, title, status;
SELECT id,title,status FROM crud_lab.tasks
WHERE workspace_id=10
ORDER BY created_at DESC,id DESC LIMIT 2;
UPDATE crud_lab.tasks SET status='doing'
WHERE workspace_id=10 AND id=1 AND status='todo'
RETURNING id,status;
DELETE FROM crud_lab.tasks
WHERE workspace_id=20 AND title='私有空间任务'
RETURNING id;
```

首次初始化后，插入返回三行；空间十的列表只返回两项；状态更新首次返回一行，再执行返回零行，因为当前状态已经不是待办。编号只在全新表中预期从一开始，反复实验应使用 `RETURNING` 得到的真实编号，不能假定序列连续或每次重置。

Node 中用 `pg` 参数化传值，连接参数从本地环境读取。下面片段假定 `pool` 已创建，`authorizedWorkspaceId` 来自服务端已验证的成员授权；不是直接相信客户端传入的空间编号。

```ts
const result = await pool.query(
  `UPDATE crud_lab.tasks SET title=$1
   WHERE workspace_id=$2 AND id=$3
   RETURNING id, title, status`,
  [input.title, authorizedWorkspaceId, taskId],
)
if (result.rowCount !== 1) {
  throw new Error('任务不存在或不可访问')
}
```

占位符只能替代数据值，不能直接替代表名、列名和排序方向。允许用户选择排序时，用代码中的固定白名单映射到受控片段；不要把原始字符串拼接进 SQL。给值手工加单引号也不等于参数化，既可能注入，也会在空值和类型转换上出错。

## 失败时间线与取舍

一种常见失败是请求甲先读到任务待办，请求乙随后完成任务，甲仍无条件改成进行中。条件更新可以把“只有待办才能开始”放到同一语句，零行结果就成为可识别的冲突。若界面需要区分已删除、无权限和状态变化，还需额外设计错误协议，不能只凭零行就猜测原因并泄露存在性。

大量 `OFFSET` 分页会跳过越来越多的记录，动态列表还可能因插入产生重复或漏项。初期管理页可以采用偏移分页，深列表再设计基于排序键的游标。游标仍需要空间条件、稳定排序和正确索引，不能单靠编码一个编号解决全部分页问题。

## 练习与验收

让任务标题包含单引号和类似 SQL 的文本，验证它只被保存为数据。重复执行状态转换，第一次一行、第二次零行；用另一个空间的任务编号调用更新，确认不修改任何行。验收要记录输入、受影响行数与返回结果，并说明当前示例没有实现完整 HTTP 授权服务。

## 官方参考

- [PostgreSQL 数据修改](https://www.postgresql.org/docs/current/dml.html)
- [PostgreSQL 查询](https://www.postgresql.org/docs/current/queries.html)
- [node-postgres 参数化查询](https://node-postgres.com/features/queries)

[返回全栈课程](/view/learning/fullstack/)
