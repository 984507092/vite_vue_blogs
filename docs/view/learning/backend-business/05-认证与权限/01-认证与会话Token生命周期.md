---
title: "认证与会话 Token 生命周期：登录、续期、过期与撤销"
description: "以订单 API 区分身份、应用会话、access token 和 refresh token，设计可撤销的多端登录状态。"
track: backend-business
stage: "05-认证与权限"
order: 1
date: 2026-12-07
sources:
  - https://www.rfc-editor.org/rfc/rfc9700
  - https://www.rfc-editor.org/rfc/rfc7009
  - https://www.rfc-editor.org/rfc/rfc7662
  - https://openid.net/specs/openid-connect-core-1_0.html
---

# 认证与会话 Token 生命周期：登录、续期、过期与撤销

> 第一次写接口，先跟着做：[从零写login与注册路由](../01-业务与接口设计/00-第一个接口与路由入门.md)。按文件创建、请求参数、处理函数、运行和测试步骤，完成真实账号密码登录，再带Token访问订单。

<MechanismDiagram id="saas-auth-token-trust-chain" title="Access Token：验签、会话与授权分层" />

**读图：** 左列从受限Bearer输入进入预先登记的issuer与算法策略，用受控JWKS验证签名和声明；未知kid只触发有界刷新，不允许token指定任意取钥地址。右列随后检查会话、账号及当前版本，再进入订单授权。横向箭头是证据交接，不是验签后自动拥有订单权限。公钥缓存有轮换与紧急撤销窗口，在线证据不可用时按明确政策拒绝服务，不能跳过检查。

## 本课解决什么问题

买家刚退出登录，另一个标签页却还能取消订单；管理员停用账号，已经签发的 JWT 仍能被离线验证。这两个现象都不是“签名算法坏了”，而是系统只验证了一张凭证，没有设计凭证背后的生命周期。本课先建立会话模型，后续才讨论 JWT、SSO 和权限。前置是 HTTP、Cookie、事务和 Promise；可先复习 [Node HTTP 基础](../../node/02-核心能力/05-HTTP服务器与状态码.md)。

认证回答请求对应哪个可信主体，授权回答该主体能否执行本次动作。账号、浏览器会话、access token、refresh token 是四种对象：一个账号可以有多端会话，一个会话可以陆续签发多张短期 access token，refresh token 用于向授权服务换取新凭证。JWT 是一种令牌格式，不是登录流程、账号数据库或撤销服务；把它解码得到 `sub` 也不等于完成认证。

## 先选清楚浏览器与 API 的边界

订单 API 的协议是 `Authorization: Bearer <access_token>`。公共 `GET /health` 是明确例外，`/api/v1/orders` 的列表、详情和命令都必须先过全局验证。浏览器可以通过 BFF 持有一个不透明会话 Cookie，由 BFF 在服务器侧保存 OAuth 令牌并调用订单 API；也可以是经过评估的直接 API 客户端。本阶段优先用 BFF 解释网页登录，避免把长期 refresh token 交给页面 JavaScript。

Cookie 的 `HttpOnly` 减少脚本直接读取，`Secure` 限制 HTTPS 传输，`SameSite` 影响跨站携带；这些属性不等于完整 CSRF 防护，更不能防止所有 XSS 代用户发送请求。Cookie 自动附带的写入口还需验证来源并采用相应 CSRF 方案。Bearer API 也必须限制允许来源、令牌受众和授权范围。不要把两种入口的防护条件混成“用了 JWT 就没有 CSRF”。

access token 不放在 URL、跳转参数、截图或访问日志中。直接客户端通常只在受控内存中持有短期令牌，页面重载需要重新建立状态；长期存入 localStorage 会扩大 XSS 后的凭证读取风险。BFF 则只给浏览器不可预测的会话标识，服务器持有 refresh token 并限制读取权限。具体部署的跨站登录、Cookie 域和代理地址必须在真实浏览器验证。

## 一条完整的生命周期

登录成功后，认证服务建立 `session_id`，关联稳定主体与有效期，再签发对应 access token。主体以受信 `issuer + subject` 标识；不同 IdP 的相同 `sub` 字符串不能自动合并账号。登录创建会话不代表该主体已经是 `tenant-a` 成员，租户 membership 由后续独立关口确认。

调用订单接口时，先验证令牌签名与声明，再根据撤销策略检查账号和会话。假设示例把 access token 设为五分钟，这只是风险和可用性的教学取值，不是规范强制期限。五分钟到期后，客户端向授权服务使用 refresh token 续期；订单资源服务器不应该把“过期 JWT 再签一遍”当作续期。

轮换 refresh token 时，要在同一原子状态变更中消费旧令牌并生成新的活动记录。同一旧令牌再次出现，可能是泄露重放，也可能是客户端错误并发；应按既定政策阻止重用并处理整个 token family。多个标签页或多实例 BFF 要协调刷新，不能让每个请求各自无限换令牌。新 access token 到手后才替换客户端使用的版本。

退出本端时使应用会话失效，删除浏览器 Cookie，按授权服务能力撤销 refresh token；如果订单 API 只做离线 JWT 检查，旧 access token 仍可能用到 `exp`。要求立即失效的业务应增加受控会话/账号版本检查或在线 introspection，并明确故障政策。不存在“删除浏览器变量就使所有已复制 JWT 无效”的机制。

## 会话表需要保存什么

下面是教学数据模型，不是要求订单示例已经实现真实 IdP。`subject` 不保存姓名，`session_id` 不使用设备型号推导；设备名称只供用户识别，不能参与认证。refresh token 的实际保管应交成熟认证组件或受保护的服务端存储，不能把明文作为普通业务日志。

```sql
CREATE TABLE app_sessions (
  session_id TEXT PRIMARY KEY,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  family_id TEXT NOT NULL,
  session_version INTEGER NOT NULL DEFAULT 1 CHECK(session_version >= 1),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  CHECK(expires_at > created_at)
);
CREATE INDEX sessions_by_subject ON app_sessions(issuer, subject);
```

如果采用不透明 refresh token 自行维护记录，也应只通过标准安全随机生成和成熟凭证模块处理，用不可逆摘要查询，原子记录消费状态，并保护服务器端密钥及数据库；本课不手写签名、加密或 OIDC 解析器。业务库中的 `family_id` 是恢复和撤销的关联，不自动提供可靠轮换算法。

## 可运行的撤销实验

保存为 `session_lifecycle.py`，用 Python 3 执行 `py -3 session_lifecycle.py`。它只验证服务端会话状态政策，不验证真实 JWT，也不签发 OAuth 令牌。

```python
import sqlite3

db = sqlite3.connect(":memory:")
db.execute("""CREATE TABLE sessions(
  sid TEXT PRIMARY KEY, sub TEXT, version INTEGER,
  expires_at INTEGER, revoked_at INTEGER)""")
db.execute("INSERT INTO sessions VALUES(?,?,?,?,NULL)", ("session-a", "buyer-a", 1, 2000))

def authenticate(sid, token_version, now):
    row = db.execute(
        "SELECT sub,version,expires_at,revoked_at FROM sessions WHERE sid=?", (sid,)
    ).fetchone()
    if row is None or row[3] is not None or now >= row[2] or token_version != row[1]:
        return 401
    return row[0]

assert authenticate("session-a", 1, 1000) == "buyer-a"
with db:
    db.execute("UPDATE sessions SET revoked_at=?,version=version+1 WHERE sid=?", (1100, "session-a"))
assert authenticate("session-a", 1, 1200) == 401
assert authenticate("missing", 1, 1200) == 401
print("active -> revoked; copied credential rejected")
db.close()
```

预期输出一行，复制过的凭证因为查询到会话已撤销而失败。若删除数据库检查，仅凭尚未过期的有效签名无法得到同样结论。这个对照能帮助你把“令牌密码学有效”和“业务仍接受此会话”分开。

## 订单流程中的失败案例

`buyer-a` 的会话无效时返回 401；有效登录但没有 `orders:ship` 时返回 403；有读权限却查询其他买家或其他租户订单时按本项目协议返回 404。不要把所有拒绝都映射为 401，否则前端会反复刷新令牌，掩盖真实授权问题。订单状态或库存冲突是 409，输入校验失败是 422，也不能靠重新登录解决。

会话过期、主动注销和账号停用可以有不同审计事件，但客户端错误响应不应泄露令牌正文。日志只记录受控请求 ID、会话记录 ID、失败类别和必要主体标识，按照保留政策脱敏；不要记录 Authorization、Cookie、授权码或 refresh token。

当前三栈实验会使用 fixture issuer 产生可测凭证。它证明测试配置下的验证和授权链，不代表已接通 Keycloak、账号注册、找回密码、MFA 或真实单点退出。真实 IdP 接入必须按第 3、4 课另行配置并联调。

## 练习与验收

给同一买家建立两条会话，验证只撤销一条不会影响另一条，再增加“退出所有设备”的主体版本。列出旧 access token 在纯离线验证和在线会话检查下的不同有效窗口。验收记录登录、续期并发、到期、主动撤销及服务不可用五种情况，说明何时是 401、何时应拒绝服务而非伪装成用户登出。

官方资料核验日为 2026-12-07。依据：[OAuth 安全最佳实践](https://www.rfc-editor.org/rfc/rfc9700)、[令牌撤销](https://www.rfc-editor.org/rfc/rfc7009)、[令牌 introspection](https://www.rfc-editor.org/rfc/rfc7662)。

[阶段目录](./index.md) · [下一课：全局 JWT 验证与撤销](./02-全局JWT验证与撤销.md)
