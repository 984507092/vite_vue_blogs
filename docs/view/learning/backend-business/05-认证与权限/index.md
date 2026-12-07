---
title: "认证与权限：订单 SaaS 的身份、会话与授权边界"
description: "八个独立知识点，从全局认证、OIDC单点登录与退出，到角色、套餐能力、租户归属和撤权一致性。"
track: backend-business
stage: "05-认证与权限"
date: 2026-12-07
sources:
  - https://www.rfc-editor.org/rfc/rfc9700
  - https://openid.net/specs/openid-connect-core-1_0.html
  - https://docs.nestjs.com/security/authorization
---

# 认证与权限：订单 SaaS 的身份、会话与授权边界

这一阶段沿同一条订单请求建立证据：先知道请求是谁，再确认选中租户的成员关系、动作权限、商业能力与订单数据范围。登录成功不是所有业务权限的总开关，菜单隐藏也不是后端授权。完成前面的接口基础后，按下列顺序阅读；Node、NestJS、Python采用相同业务协议，但由各栈的全局组件接入。

## 学习顺序

1. [认证与会话 Token 生命周期](./01-认证与会话Token生命周期.md)：区分账号、会话、access/refresh token与撤销窗口。
2. [全局 JWT 验证与撤销](./02-全局JWT验证与撤销.md)：算法、issuer/audience、时间、JWKS缓存与轮换，以及三栈全局接线。
3. [OIDC 单点登录与 PKCE](./03-OIDC单点登录与PKCE.md)：Keycloak配置、state/nonce、授权码回调、ID与access token的不同用途。
4. [单点退出与多端会话](./04-单点退出与多端会话.md)：RP本端、所有设备、IdP退出、back-channel通知和refresh重放。
5. [RBAC角色与权限表](./05-RBAC角色与权限表.md)：租户成员、角色、动作键、关系查询与默认拒绝。
6. [菜单按钮与功能授权](./06-菜单按钮与功能授权.md)：展示能力与后端授权、SaaS entitlement和订单状态的交集。
7. [资源数据权限与租户上下文](./07-资源数据权限与租户上下文.md)：可信membership、tenant/owner过滤、条件写与越权负例。
8. [权限变更与缓存版本](./08-权限变更与缓存版本.md)：撤权生效点、版本化缓存、消息丢失与提交竞态。

## 怎样运行与怎样记录

第1、4、5、7、8课提供Python标准库SQLite实验，第6课提供无依赖Node实验；按文中名字保存后运行，不要求真实密钥。第2课的jose与第3课的OIDC客户端在独立目录安装，不改变文档站依赖。SSO给出可操作Keycloak步骤与接线伪代码，真实IdP网络、Cookie、回调和退出联调需要另记证据。

配套订单项目使用fixture issuer时，应报告它覆盖的签名/声明/权限负例，不能写成已经完成企业SSO、真实计费、所有设备撤销或分布式授权。Node、Nest、Python的实现和测试以各自课程与项目README为准；本阶段SQL模型用来解释扩展设计，不将教学表结构自动当成现有项目全量迁移。

## 阶段验收

拿一条发货请求说明：凭证由谁验证，主体如何映射，tenant头为什么不可信，谁拥有`orders:ship`，套餐是否允许，订单是否属于该tenant，paid与expectedVersion在哪里检查，撤权何时生效。再展示401/403/404/409/422的不同负例，确认数据库和外部副作用没有越界。能分别说明签名有效、会话有效、动作允许、数据可见和状态可变，才算真正掌握这条链。

[返回企业后端与 SaaS 订单路线](../index.md)
