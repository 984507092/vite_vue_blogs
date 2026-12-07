---
title: "RBAC：从角色名称到可审计的订单权限表"
description: "把用户、租户成员、角色与动作权限分开，设计参数化查询与默认拒绝的后端授权。"
track: backend-business
stage: "05-认证与权限"
order: 5
date: 2026-12-07
sources:
  - https://docs.nestjs.com/security/authorization
  - https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
  - https://www.sqlite.org/foreignkeys.html
---

# RBAC：从角色名称到可审计的订单权限表

<MechanismDiagram id="saas-auth-order-permission-intersection" title="订单授权：动作、套餐与资源条件相交" />

**读图：** 左列可信身份先通过选中租户的active membership，角色关系给出后端定义的动作能力；右列套餐投影只决定租户购买或获授的feature，不自动给用户角色。两条证据在资源入口相交，再把tenant、owner范围和订单状态/版本带入查询或更新。页面菜单和按钮只是结果投影，直接HTTP也必须走同样门禁。任一条件未知或不满足都不因按钮可见而放行。

## 角色为什么不能直接写进所有 if

订单最初只有买家与仓管，容易写成 `if role === 'admin'`；后来出现只读客服、临时仓管与租户自定义角色，每个接口都复制角色判断，撤销一项权限时无法知道哪些分支漏改。RBAC 让角色成为一组权限的管理单位：用户通过某租户 membership 获得角色，角色关联稳定动作权限，接口只询问所需能力。

前置是可信身份与会话。`buyer-a` 可以在 `tenant-a` 当买家，在另一个租户当仓管；角色不应直接挂在用户全局表上。名字叫“管理员”的角色也不默认跨租户。JWT 内角色声明可能过期，若本系统允许角色由数据库管理，实时权限应来自其权威关系或明确版本的可信缓存，不能把客户端提交的角色字符串当证据。

本课程动作键固定为 `orders:read/create/cancel/ship/receive`。角色名称面向管理员可修改，权限键面向程序长期契约；“仓库操作员”改名不应要求更新所有路由。RBAC 回答允许什么动作，订单归属与状态仍在第 7 课处理：持有 `orders:cancel` 不代表能取消其他买家的订单，持有 `orders:ship` 也不能发货未付款订单。

## 用外键把租户关系写进结构

下面是 SQLite 教学模型，表名用于说明授权关系；配套三栈项目可能用较小 fixture 数据，应按实际实现验证，不宣称这些管理表已全部上线。所有包含租户角色的关系都带 `tenant_id`，复合外键防止把另一个租户的角色误授给本租户成员。

```sql
PRAGMA foreign_keys = ON;
CREATE TABLE memberships (
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('active','suspended')),
  policy_version INTEGER NOT NULL DEFAULT 1 CHECK(policy_version >= 1),
  PRIMARY KEY(tenant_id, user_id)
);
CREATE TABLE roles (
  tenant_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  PRIMARY KEY(tenant_id, role_id)
);
CREATE TABLE permissions (
  permission_key TEXT PRIMARY KEY
);
CREATE TABLE role_permissions (
  tenant_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  permission_key TEXT NOT NULL,
  PRIMARY KEY(tenant_id, role_id, permission_key),
  FOREIGN KEY(tenant_id,role_id) REFERENCES roles(tenant_id,role_id),
  FOREIGN KEY(permission_key) REFERENCES permissions(permission_key)
);
CREATE TABLE member_roles (
  tenant_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  PRIMARY KEY(tenant_id,user_id,role_id),
  FOREIGN KEY(tenant_id,user_id) REFERENCES memberships(tenant_id,user_id),
  FOREIGN KEY(tenant_id,role_id) REFERENCES roles(tenant_id,role_id)
);
```

在真实库还会增加内部 users 与 tenants 的外键、审计、创建者和版本等字段。`PRAGMA foreign_keys=ON` 要对每个 SQLite 连接启用，不能只在建表脚本里执行一次后假设连接池全继承。PostgreSQL 的行锁与隔离行为也不能由 SQLite 实验推定。

active membership 是授予权限的前提。暂停成员时，保留角色分配可以便于审计，但查询必须排除该成员；删除 membership 采用限制删除或显式联动策略，不能任意关闭外键以方便脚本。角色创建与角色授权通常需要独立管理权限，不能因为用户拥有 `orders:ship` 就能编辑角色表。

## 参数化查询比前端角色判断可靠在哪里

接口已验证 `(issuer, subject)` 并映射内部 `user_id`，又验证选中的 membership，才查询权限。参数来自可信上下文或程序定义的权限常量，不直接拼到 SQL 字符串。

```sql
SELECT DISTINCT rp.permission_key
FROM memberships AS m
JOIN member_roles AS mr
  ON mr.tenant_id=m.tenant_id AND mr.user_id=m.user_id
JOIN role_permissions AS rp
  ON rp.tenant_id=mr.tenant_id AND rp.role_id=mr.role_id
WHERE m.tenant_id=:tenant_id
  AND m.user_id=:user_id
  AND m.status='active';
```

程序把结果转为集合，再检查本路由要求。例如创建订单要求 `orders:create`，发货要求 `orders:ship`。接口的动作常量由后端路由声明，不能接受请求 JSON 的 `requiredPermission`。未知权限键应默认拒绝或作为配置错误启动失败，不能解释为“没有特殊限制”。

权限集合采用多角色并集是本课程的明确策略，不是所有 RBAC 系统的普遍规则。若要显式 deny、角色继承或职责分离，需要定义优先级、循环检测和冲突处理，不能随手添加 `deny=true` 后让最后一条SQL决定。高风险操作还可要求不同主体复核；一个“超级角色”不能替代这些业务不变量。

## 可运行的最小权限实验

保存为 `rbac.py`，执行 `py -3 rbac.py`。为缩短实验，使用单表物化授权结果模拟上述 join 的输出，明确它不是生产角色管理实现；它验证默认拒绝、active门禁和动作区分。

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.executescript("""
CREATE TABLE membership(tenant TEXT,user TEXT,status TEXT,PRIMARY KEY(tenant,user));
CREATE TABLE grants(tenant TEXT,user TEXT,permission TEXT,PRIMARY KEY(tenant,user,permission));
INSERT INTO membership VALUES('tenant-a','buyer-a','active');
INSERT INTO membership VALUES('tenant-a','warehouse-a','active');
INSERT INTO membership VALUES('tenant-b','buyer-a','suspended');
INSERT INTO grants VALUES('tenant-a','buyer-a','orders:create');
INSERT INTO grants VALUES('tenant-a','warehouse-a','orders:ship');
INSERT INTO grants VALUES('tenant-b','buyer-a','orders:create');
""")

def allowed(tenant, user, permission):
    return db.execute("""SELECT 1 FROM membership m JOIN grants g
      ON g.tenant=m.tenant AND g.user=m.user
      WHERE m.tenant=? AND m.user=? AND m.status='active' AND g.permission=?""",
      (tenant, user, permission)).fetchone() is not None

assert allowed('tenant-a','buyer-a','orders:create')
assert not allowed('tenant-a','buyer-a','orders:ship')
assert allowed('tenant-a','warehouse-a','orders:ship')
assert not allowed('tenant-b','buyer-a','orders:create')
assert not allowed('tenant-a','missing','orders:create')
print('create/ship separated; inactive and unknown denied')
db.close()
```

预期一行；把 active 条件删掉，暂停成员负例就会错误放行。完整练习将物化 grants 改成上面三张关联表，角色变更只改关系，不改接口 if。这样能区分“示例中的查询证明”与“完整角色后台已经实现”。

## 订单路由怎样声明权限

Node 在全局认证与租户解析后使用受控路由表：`POST /api/v1/orders` 对应 create，`POST /api/v1/orders/:id/ship` 对应 ship。Nest 可用 `@RequirePermissions('orders:ship')` 的元数据与全局权限 Guard；必须明确无注解路由是拒绝、公开还是另有分类，不能让漏注解变成放行。FastAPI 用统一工厂依赖 `require_permission('orders:ship')` 或 APIRouter 的依赖组合，与JWT认证依赖分工。

多个要求是“全部满足”还是“任一满足”要由装饰器名称或参数清楚表达。一个仓库查看接口可能允许买家读自己的订单和仓管读本租户待发货订单，但两者的资源范围不同，不能在权限 Guard 一句 `some()` 后就读取任意订单。第 7 课将把范围落到 SQL。

## 失败案例、管理事务与验收

角色标识缺租户会导致串租户授权；成员暂停后缓存未失效会延长越权窗口；把roleId当permissionKey会让改名破坏接口；只保护写接口会泄露订单列表。角色变更、权限版本增加和审计应处在同一数据库事务，管理员不能授予自己没有权管理的租户。新增权限默认不自动加入已有所有角色，先检查变更影响。

本项目无凭证是401，有身份但无动作权限是403，越资源范围是404。审计记录actor、tenant、角色/权限变更前后摘要与版本，不存Bearer正文。测试既覆盖角色获得能力，也覆盖删除权限、暂停membership与另租户同名角色均不放行。

练习为只读客服建立角色，只能读取许可范围，不可发货；再为仓管增加读权限并验证买家仍不能发货。提交权限矩阵、实际API负例、角色变更事务和缓存失效策略。验收能解释动作权限、资源范围和订单状态分别在哪里判断。

官方资料核验日为2026-12-07。依据：[OWASP授权实践](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)、[Nest 授权](https://docs.nestjs.com/security/authorization)、[SQLite外键](https://www.sqlite.org/foreignkeys.html)。

[上一课：退出与多端会话](./04-单点退出与多端会话.md) · [阶段目录](./index.md) · [下一课：菜单按钮与功能授权](./06-菜单按钮与功能授权.md)
