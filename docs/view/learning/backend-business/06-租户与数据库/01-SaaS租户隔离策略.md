---
title: SaaS租户隔离策略
description: 从共享表到独立数据库，建立请求、缓存和后台任务的租户边界。
track: backend-business
stage: 06-租户与数据库
order: 1
---

# SaaS租户隔离策略

<MechanismDiagram id="saas-tenant-scope" title="租户隔离：身份、成员关系与每个资源入口" />

**读图：** 从登录主体和租户选择器共同进入成员查询；只有服务端验证通过才能形成可信上下文。上下文贯穿SQL、缓存与异步任务，不由请求体覆盖。右列展示同一个租户边界在不同介质上的投影，并非把header直接拼成授权结果。

SaaS 的租户是客户组织边界，同一用户可能属于多个租户。用户登录成功只证明身份；进入某租户还需要有效成员关系。前置：[租户可信上下文](../05-认证与权限/07-资源数据权限与租户上下文.md)。

## 三种隔离模型

| 模型 | 成本和优势 | 主要代价 |
| --- | --- | --- |
| 共享数据库、共享表 | 成本低、统一迁移；每行tenant_id | 所有读写、约束、缓存、任务都必须隔离 |
| 每租户schema | 命名空间分开 | 迁移数量、search_path和连接池管理复杂 |
| 每租户数据库 | 恢复、容量和故障边界更独立 | 连接数量、调度、迁移与跨租户统计成本高 |

本课程先用共享表。独立数据库也需要身份与成员校验；“连接另一个库”不能由未经验证的客户端字段决定。重要客户可以以后迁移到独立实例，但业务层继续使用显式 tenant context。

## 从选择器到可信上下文

```text
验证token得到userId
  → 读取X-Tenant-Id（只是用户选择）
  → SELECT membership WHERE tenant_id=? AND user_id=? AND status='active'
  → 检查tenant未停用、订阅能力与操作权限
  → 构造不可由body覆盖的{tenantId,userId,permissions}
```

域名、路径、header都可以用来选择租户。最终租户身份必须落在服务端查得的成员关系内。后台客服跨租户操作另设受审计的管理员流程，不要用 `tenantId='*'` 穿透普通Repository。

## 不止SELECT加一个where

```sql
SELECT * FROM orders
WHERE tenant_id=$1 AND id=$2 AND buyer_id=$3;

UPDATE orders SET status='completed', version=version+1
WHERE tenant_id=$1 AND id=$2 AND buyer_id=$3
  AND status='shipped' AND version=$4
RETURNING *;
```

关联表使用复合外键，防止 `tenant-a` 的订单明细引用 `tenant-b` 商品。唯一约束要按实际业务作用域建，例如商品编码通常 `(tenant_id,sku_code)`，而支付提供方事件id通常按 provider+merchant account 唯一。不要机械地给所有唯一键都加租户而破坏外部事实去重。

Redis键、对象存储键、日志检索、搜索索引、导出文件、WebSocket room和队列payload也要保留租户范围。消费者收到事件后验证租户与资源匹配，不能拥有“从任意payload直接执行SQL”的特权。

## 必测攻击路径

用户a拿到用户b的订单id，分别尝试详情、分页、取消、发货、导出和订阅。再构造“同租户其他人”和“其他租户”两组；只测跨租户会遗漏同租户数据权限。最后在同一连接池连接上连续处理A、B租户，确认没有上下文残留。

RLS 可以作纵深防御，见[连接池与RLS](./04-连接池与RLS边界.md)。它不能替代路由操作权限和成员资格校验。[PostgreSQL RLS官方说明](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)说明了表所有者与超级用户的绕过边界。
