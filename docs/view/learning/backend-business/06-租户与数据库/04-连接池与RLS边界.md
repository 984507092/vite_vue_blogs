---
title: 连接池与RLS边界
description: 在事务内设置租户上下文，理解连接复用与RLS绕过角色。
track: backend-business
stage: 06-租户与数据库
order: 4
---

# 连接池与RLS边界

<MechanismDiagram id="saas-tenant-scope" title="租户隔离：身份、成员关系与每个资源入口" />

**读图：** 从登录主体和租户选择器共同进入成员查询；只有服务端验证通过才能形成可信上下文。上下文贯穿SQL、缓存与异步任务，不由请求体覆盖。右列展示同一个租户边界在不同介质上的投影，并非把header直接拼成授权结果。

RLS即行级安全策略，可在SQL执行时限制可见与可写的行。本课使用PostgreSQL，不把SQLite测试当作RLS验收。前置：[SaaS租户模型](./01-SaaS租户隔离策略.md)。

## 连接池为什么容易串租户

连接池不是每个请求独占的新会话。A请求设置的会话变量可能留给下一次B请求。请求结束只释放连接而不清理状态，就可能串租户。使用同一个已获取连接开启事务，设置仅事务有效的参数，再执行所有业务SQL。

```js
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query("SELECT set_config('app.tenant_id',$1,true)", [ctx.tenantId]);
  // true表示transaction-local；必须先验证membership。
  const result = await client.query(
    'SELECT id FROM orders WHERE tenant_id=$1 AND id=$2',
    [ctx.tenantId, orderId]
  );
  await client.query('COMMIT');
  return result.rows;
} catch (error) {
  await client.query('ROLLBACK');
  throw error;
} finally {
  client.release();
}
```

不要在 `pool.query('BEGIN')` 后继续 `pool.query(...)`，那可能分配到不同连接。连接失败到无法回滚时应销毁该连接而非归还为健康连接，按驱动接口实现。

## 策略示例

```sql
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
CREATE POLICY orders_tenant ON orders
USING (tenant_id = current_setting('app.tenant_id', true))
WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
```

`USING`限制现有行，`WITH CHECK`限制写入后的行；未设置上下文时应不能读写任何租户行。只给orders开策略不会自动保护items、payments、audit等其他表。应用登录角色不得是superuser或带BYPASSRLS；表所有者的绕过行为也必须按官方说明处理。迁移角色与业务角色分开。

RLS只检查数据范围，不替你判断“此用户是否允许ship”。如果攻击者能任意执行SQL并设置任意tenant变量，这种应用自设上下文也不能构成独立安全边界。仍需参数化SQL、最小数据库权限与应用层授权。

## 真实验收方法

使用和生产应用一样的受限角色测试，不能用postgres超级用户做完测试就宣布RLS通过。A、B请求交替复用一个连接；漏设上下文、跨租户插入、JOIN、子查询和后台任务都要测试。备份、迁移与管理任务需要受控权限，避免只备份某个租户却误以为备份全库。

本地三栈示例没有启用RLS。完整策略与真实角色连接验证是迁移PostgreSQL时的一项独立验收，见[官方RLS文档](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)。
