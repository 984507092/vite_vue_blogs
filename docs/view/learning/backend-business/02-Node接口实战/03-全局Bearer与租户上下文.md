---
title: "全局 Bearer 与租户上下文：先验证身份再选择工作空间"
description: "以多租户订单真实接口掌握全局 Bearer 与租户上下文，含可运行实验、失败对照和验收。"
track: "backend-business"
stage: "02-Node接口实战"
order: 3
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/crypto.html
  - https://nodejs.org/docs/latest-v24.x/api/http.html
---

# 全局 Bearer 与租户上下文：先验证身份再选择工作空间

<MechanismDiagram id="saas-http-request-boundaries" title="订单请求的验证边界" />

**读图：** 沿左列向下读取一次受保护请求：先验证Bearer，再由SQLite成员关系确定tenant和角色，随后判断路由能力，读取有限JSON并验证结构，最后调用领域。右列展示拒绝和完成出口。认证或输入通过不意味着拥有对象，Service之后仍需检查归属、状态和版本；Nest的正文读取顺序是本项目关闭默认parser后的明确选择。

本课目标是能追踪身份从请求头进入后端的完整验证过程，并说明为什么客户端选择tenant不等于获得tenant权限。前置是会发送请求头。代码位于实验包 `shared/auth.cjs` 和 `node/server.cjs`。这是本地HS256 fixture认证实验，生产SSO与OIDC不在当前已联调范围；不要把能够签发本地token解释成已经接入企业登录。

## 全局意味着所有受保护入口共享验证门

Node入口精确的 `GET /health` 与 `POST /api/v1/auth/login` 是公共例外；login会改为验证用户名密码，详见[第一个login接口](./00-从零编写login接口.md)。其余受保护请求先执行 `verifyBearer`，再调用领域的 `resolvePrincipal` 查询SQLite membership并生成租户上下文。不能用“路径包含auth/health”这类宽泛条件豁免整片路径。认证失败返回401，已登录但选择了无membership的租户返回403，两个状态反映不同的补救动作。

Bearer的含义是持有者可使用，令牌不应出现在URL查询字符串、异常堆栈或请求日志。项目只在本机回环地址运行，正式传输应使用HTTPS。签名保证内容被指定密钥认可，不为正文加密；任何拿到token的人都能解码看到claims，所以其中不应携带密码或敏感业务正文。客户端也不能通过“解码后看见sub”证明token有效。

验证器先限制头部格式和长度，要求三段base64url；对原始ASCII片段计算预期HMAC并以等长的 `timingSafeEqual` 比较，不先解码重编码后验签。验签通过后以严格UTF-8解码header与payload，非法字节、BOM前缀或无效JSON都拒绝；固定要求 `alg=HS256`、`typ=JWT`，拒绝改变算法的声明。再检查issuer、audience、sub类型、iat/exp安全整数、是否过期以及最长有效时长。exp等于当前秒即失效；iat容许五秒未来偏差。本地fixture故意收窄到这套协议，不声称覆盖所有JWT变体。

## tenant头是选择器，membership才是授权事实

buyer-b在tenant-a和tenant-b都有买家membership；buyer-a只在tenant-a。请求 `X-Tenant-Id: tenant-b` 是想进入该工作空间，`resolvePrincipal` 必须在SQLite成员表查到active=1的对应关系后才能构造上下文。token里即使额外塞了role或permissions，后端也不会采用它们；角色来自数据库，角色到权限的映射仍是教学固定表。写事务内领域会再次重查membership，因此Guard通过后撤销的旧上下文不能继续写入。项目没有通用角色管理HTTP、外部IdP或权限缓存联调，不应把四条seed成员记录当作完整企业IAM。

上下文只携带sub、tenantId、role和权限集合，每次请求独立生成。不要用模块全局变量保存“当前租户”，否则异步交错时后一个请求会覆盖前一个请求。当前同步领域方法显式接收principal，数据范围因此容易检查；未来引入AsyncLocalStorage可减少参数传递，但也应保留领域边界校验，并测试上下文在异步任务中是否正确传播。

## 完整实验：过期、伪造与跨租户选择

把以下JS保存为实验包根目录 `lesson.cjs`，执行 `node lesson.cjs`。示例密钥只供本次内存实验；日常启动必须用 `npm run setup` 生成本机随机值，不要复制教学字符串作为部署密钥。

```js
const { issueToken, verifyBearer } = require('./shared/auth.cjs');
const { createDomain } = require('./shared/domain.cjs');
const domain = createDomain(':memory:');
const secret = 'lesson-only-' + 's'.repeat(48);
const token = issueToken('buyer-b', secret, { now: 100, lifetime: 60 });
const subject = verifyBearer('Bearer ' + token, secret, 101);
console.log(subject, domain.resolvePrincipal(subject, 'tenant-b').role);
for (const run of [
  () => verifyBearer('Bearer ' + token, secret, 160),
  () => verifyBearer('Bearer ' + token + 'x', secret, 101),
  () => domain.resolvePrincipal('buyer-a', 'tenant-b')
]) {
  try { run(); }
  catch (error) { console.log(error.status, error.code); }
}
domain.close();
```

输出第一行为 `buyer-b buyer`，随后两次 `401 UNAUTHENTICATED`，最后 `403 TENANT_FORBIDDEN`。固定now避免测试随墙上时间波动。过期token可能仍有正确签名，但授权使用时间已经结束，所以验签与验claims缺一不可。篡改最后一段后HMAC比较失败；换tenant则发生在身份已确认之后，因此返回403。

## 从本地issuer迁移到生产登录

本地 `scripts/token.cjs` 是掌握签名密钥的开发者工具；普通学习客户端应调用login，只有SQLite中的salt+scrypt密码验证成功后才签发token，不接受任意username直接领票。生产通常由受信IdP发行access token，API固定允许的算法、issuer、audience和JWKS来源；密钥轮换、撤销、时钟、错误回退都要有明确策略。OIDC授权码与PKCE登录还需state、nonce和回调校验；这些不是把HS256密钥换成URL就能完成。ID token的受众可能是前端客户端，不能自然当成当前API的access token。

在本机遇到401，先看token是否由同一.env密钥签发、是否超过10分钟、请求是否带了完整Bearer前缀。不要为了快速恢复关闭签名或只decode。遇到403先核对tenant选择器与membership，再检查路由权限；不要自动切到某个“默认大租户”。缺失tenant也会拒绝，避免无意访问与用户预期不同的工作空间。

## 验签和声明校验的真实顺序

以下为验证器原文摘录，依赖同文件的signature、secretValue、固定issuer/audience与fail。先对compact原片段验HMAC，再严格UTF-8与JSON解析；不能为了读claims先把不可信角色当权限。已签名但编码非法的claims也由回归测试拒绝。

```js
// source: shared/auth.cjs
function verifyBearer(header, secret, now = Math.floor(Date.now() / 1000)) {
  secretValue(secret);
  const invalid = () => fail(401, 'UNAUTHENTICATED', 'A valid Bearer access token is required');
  if (typeof header !== 'string' || header.length > 4096 || !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(header)) invalid();
  const parts = header.slice(7).split('.');
  const expected = Buffer.from(signature(parts[0] + '.' + parts[1], secret));
  const received = Buffer.from(parts[2]);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) invalid();
  let headerValue, claims;
  try {
    for (const part of parts.slice(0, 2)) if (Buffer.from(part, 'base64url').toString('base64url') !== part) invalid();
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    headerValue = JSON.parse(decoder.decode(Buffer.from(parts[0], 'base64url')));
    claims = JSON.parse(decoder.decode(Buffer.from(parts[1], 'base64url')));
  } catch { invalid(); }
  if (!headerValue || headerValue.alg !== 'HS256' || headerValue.typ !== 'JWT' || Object.keys(headerValue).length !== 2) invalid();
  if (!claims || claims.iss !== ISSUER || claims.aud !== AUDIENCE || typeof claims.sub !== 'string' || !Object.hasOwn(memberships, claims.sub)) invalid();
  if (!Number.isSafeInteger(claims.iat) || !Number.isSafeInteger(claims.exp) || claims.exp <= now || claims.iat > now + 5 || claims.exp <= claims.iat || claims.exp - claims.iat > 3600) invalid();
  return claims.sub;
}
```

## 练习与验收

用buyer-b分别选择两个tenant调用列表，确认两个范围独立；用buyer-a选择tenant-b得到403。把token中payload解码修改sub后重新编码但不重签，确认401。写一段说明解释“有签名”“有成员关系”“有发货权限”“拥有这张订单”为什么是四个不同判断。验收时只展示状态与安全错误码，不在截图或提交中泄露可用token。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [上一课](./02-输入校验与幂等键.md) · [下一课](./04-路由权限与资源归属.md)

