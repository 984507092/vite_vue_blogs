---
title: "SaaS 多租户：主体、成员关系与查询范围"
description: "通过完整实验理解SaaS 多租户的机制、失败与验收。"
track: "NestJS"
stage: "07-企业架构"
order: 41
date: 2026-12-04
sources:
  - https://docs.nestjs.com/security/authorization.md
---

# SaaS 多租户：主体、成员关系与查询范围

<MechanismDiagram id="nest-resource-authorization" title="授权链：可信主体、动作策略与资源范围同时成立" />

**读图：** 请求先验证凭证得到可信主体，再确认当前租户成员关系和动作策略；查询时继续把 owner 或 tenant 条件带入数据库。右列拒绝出口分别代表身份无效、动作禁止或资源不在授权范围。箭头表示授权证据的建立顺序，不把客户端 ownerId、角色头或猜到资源 ID 当证据。RBAC 给动作权限，ABAC 还可检查资源状态和关系，缓存与后台任务也必须保留同一范围。

## 本课目标

前置资源归属与数据库。租户代表组织或隔离业务空间，用户可能属于多个租户，角色也可能因租户不同。不能把租户标识直接当用户标识，也不能相信请求头自报哪个租户就获得访问权。每次请求先验证身份，再验证成员关系，再把租户范围传入查询。

隔离模式有共享表带租户列、独立schema和独立数据库，各有成本与风险。共享表容易运维但每个查询必须带条件，独立数据库隔离更强却增加迁移与连接管理。学习先用共享表明确机制，不因“企业”就直接建数千连接。

## 可运行隔离实验

保存tenant-lab.mjs：

```js
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
const database=new DatabaseSync(':memory:');
database.exec(`
  CREATE TABLE memberships(user_id TEXT,tenant_id TEXT,PRIMARY KEY(user_id,tenant_id));
  CREATE TABLE notes(tenant_id TEXT,id TEXT,title TEXT,PRIMARY KEY(tenant_id,id));
  INSERT INTO memberships VALUES('alice','team-a');
  INSERT INTO memberships VALUES('bob','team-b');
  INSERT INTO notes VALUES('team-a','same-id','A资料');
  INSERT INTO notes VALUES('team-b','same-id','B资料');
`);
function read(userId,tenantId,id){
  const member=database.prepare('SELECT 1 FROM memberships WHERE user_id=? AND tenant_id=?')
    .get(userId,tenantId);
  if(!member)throw new Error('租户不存在或无权');
  return database.prepare('SELECT title FROM notes WHERE tenant_id=? AND id=?')
    .get(tenantId,id);
}
assert.equal(read('alice','team-a','same-id').title,'A资料');
assert.throws(()=>read('alice','team-b','same-id'),/无权/);
console.log('相同资源标识在租户内隔离');
database.close();
```

node运行通过。相同资源标识刻意重复，让漏租户条件更容易被测试抓住；只用全局唯一随机id可能让错误查询暂时看不出来。真实表关联也应带租户复合外键，防止A租户记录引用B租户父项。

## 身份链和数据库条件

租户可从路径或受控头选择，但选择不是授权；Guard或策略服务查成员后建立可信tenantId，业务方法显式接收。列表、总数、详情、更新、删除、导出、搜索索引与工具都要范围。一个全局数据库中间件自动加条件可减少遗漏，却不能覆盖所有原始查询与关系，仍需测试和审查。

请求上下文便于日志关联，但不能隐藏所有安全参数。后台任务持久保存租户和发起主体，执行时按政策检查成员变化。缓存键、对象键和队列去重键包含租户，避免跨租户碰撞；日志也不能泄露别租户私人正文。

## 管理员与迁移

平台运维管理员和租户管理员不同，后者通常不能跨组织。跨租户支持操作需要独立受权、审计和理由，不通过一个普通查询参数关闭范围。数据导出和删除按租户设计，备份恢复可能需要单租户恢复能力，不能只考虑整库。

新增租户列的迁移先回填、验证关联和唯一键，再启用非空与复合约束，最后更新所有入口。简单给表加一列不等于隔离完成。性能索引按tenant与常用排序组合，观察热点租户，不用平均负载掩盖大租户影响。

## 练习验收

两租户同id、两用户、跨租户关系、列表总数和工具读取都测试；故意漏一处条件应变红。成员撤销后请求应被拒绝，缓存失效政策明确。验收能画身份到成员到tenant到查询的链，准确说明当前实验内存与正式持久系统的区别。

## 唯一性和关联也有租户范围

同租户邮箱、项目名或外部标识是否唯一要明确，复合唯一键表达范围。只给子表加tenant列但外键只关联全局id，仍可能形成跨租户关系；复合外键或受控仓库检查保护。迁移时先扫描坏关联，不能加约束失败后简单删除资料。

租户切换是选择当前工作空间，不是重新定义用户身份。前端可提供切换器，服务器每次验证成员，缓存与后台任务携带正确范围。停用成员后旧token和缓存何时失效要有政策，敏感写入可实时检查。

## 费用与噪声隔离

一个大租户可能占满模型并发、数据库连接或队列，数据隔离正确仍会影响别人。按租户设置配额、速率和公平调度，统计只显示其自身用量。计费数据不能信客户端自报，记录服务端实际动作与幂等业务键。

练习同时提交两个租户任务，明确容量如何分配，再验证缓存键和对象键都含租户。验收数据、权限、资源与运维四个层次，不把where条件一个字段当完整SaaS。

## 继续学习

[上一课](../07-企业架构/06-Saga补偿流程.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-企业架构/08-RBAC角色权限.md)

