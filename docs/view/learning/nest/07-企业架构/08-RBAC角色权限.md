---
title: "RBAC：角色到动作的显式映射"
description: "通过完整实验理解RBAC的机制、失败与验收。"
track: "NestJS"
stage: "07-企业架构"
order: 42
date: 2026-12-04
sources:
  - https://docs.nestjs.com/security/authorization.md
---

# RBAC：角色到动作的显式映射

<MechanismDiagram id="nest-resource-authorization" title="授权链：可信主体、动作策略与资源范围同时成立" />

**读图：** 请求先验证凭证得到可信主体，再确认当前租户成员关系和动作策略；查询时继续把 owner 或 tenant 条件带入数据库。右列拒绝出口分别代表身份无效、动作禁止或资源不在授权范围。箭头表示授权证据的建立顺序，不把客户端 ownerId、角色头或猜到资源 ID 当证据。RBAC 给动作权限，ABAC 还可检查资源状态和关系，缓存与后台任务也必须保留同一范围。

## 目标与前置

前置Guard和租户隔离。基于角色的访问控制把角色映射到允许动作，例如读者可读、编辑者可写、管理员可管理成员。角色不是资源拥有者，也不是租户范围；同为编辑者仍不能编辑另一租户资料。先分开动作许可与数据范围，组合后才完整。

不要直接在代码到处比较某个字符串角色，规则会散落并难审计。集中动作命名与权限映射，控制器声明需要动作，Guard读取元数据并调用策略；服务查询继续限定tenant或owner。装饰器只是记录要求，真正判断仍由Guard和策略执行。

## 可运行策略实验

保存rbac-lab.mjs：

```js
import assert from 'node:assert/strict';
const permissions={
  reader:new Set(['article:read']),
  editor:new Set(['article:read','article:write']),
  admin:new Set(['article:read','article:write','member:manage'])
};
function can(subject,action,resourceTenant){
  if(subject.tenantId!==resourceTenant)return false;
  return subject.roles.some(role=>permissions[role]?.has(action));
}
const editor={tenantId:'a',roles:['editor']};
assert.equal(can(editor,'article:write','a'),true);
assert.equal(can(editor,'member:manage','a'),false);
assert.equal(can(editor,'article:write','b'),false);
console.log('动作与租户范围共同判断');
```

node运行通过。未知角色或动作默认拒绝，不采用“没写规则就放行”。多角色合并是当前政策，若有显式拒绝、职责分离或角色层级，需要单独定义，不能隐含在数组顺序。

## Nest接入的责任

自定义动作装饰器记录元数据，Guard通过反射器取方法与类要求，解析可信主体角色后判断。角色数据可从已验证token或数据库读取，选择影响撤销时效；token里角色在过期前可能旧，敏感操作可实时查或使用版本。前端隐藏按钮改善体验，不执行安全。

无登录是未认证，登录但缺动作是禁止，私人资源范围也可返回不存在，政策一致。公共路由豁免要小且测试，不能用户传public字段绕过。全局Guard能减少遗漏，但不能覆盖服务被队列或工具直接调用的所有路径，核心用例仍要有授权入口。

## 角色爆炸与边界

如果为每种资源状态和关系都创建一个角色，角色数会迅速增长。作者只能改自己的草稿、审批人不能审批自己提交，这些更适合属性策略，下一课ABAC单独讲。RBAC适合稳定职责，不强行表达所有条件。

权限更改需审计、最小授权和撤销策略，管理员也受租户边界。默认授予全能管理员方便演示却不适合真实系统；测试至少有只读、编辑、管理和跨租户。缓存角色时标版本与失效，不让撤销后长期继续访问。

## 数据库与接口设计

角色、权限和成员关系分开存，唯一约束防重复，管理接口自己也需要管理权限。不能让普通用户修改自己的roles字段；输入DTO拒绝，服务白名单，数据库审计。批量赋值漏洞常从“用户资料更新”误开放角色开始。

## 练习与验收

给策略增加导出动作，只给编辑和管理员，读者拒绝；再撤销编辑角色，按你的时效政策验证。用真实HTTP测试Guard，服务层测试tenant范围，前端按钮状态另测。验收能解释角色来源、动作映射、默认拒绝、撤销与数据范围，不把一个roles数组当完整权限系统。

## 权限管理本身需要权限

授予、撤销和查看角色都属于敏感用例，普通资料更新不能修改角色字段。管理动作记录操作者、目标、租户和变化，不保存秘密。避免最后一个管理员被误删导致租户无法管理，也考虑授权者是否能授予高于自己的能力。

角色层级若存在，应防循环并清楚继承，显式拒绝与允许冲突采用固定政策。不要靠数组先后决定安全结果。小项目先简单角色映射，需求确有层级再增加复杂度。

练习给管理员撤销自身权限设计保护，写出正反例；再测角色缓存更新和旧凭证有效窗口。验收包括管理接口，不只普通读写，才能形成可维护权限体系。

## 继续学习

[上一课](../07-企业架构/07-SaaS租户隔离.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-企业架构/09-ABAC属性策略.md)

