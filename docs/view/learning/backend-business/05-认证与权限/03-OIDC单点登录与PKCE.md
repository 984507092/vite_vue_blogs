---
title: "OIDC 单点登录：授权码、PKCE、state 与 nonce"
description: "配置 Keycloak 与订单 BFF 的标准登录流程，正确处理 discovery、回调、ID token 和 API access token。"
track: backend-business
stage: "05-认证与权限"
order: 3
date: 2026-12-07
sources:
  - https://openid.net/specs/openid-connect-core-1_0.html
  - https://openid.net/specs/openid-connect-discovery-1_0.html
  - https://www.rfc-editor.org/rfc/rfc9700
  - https://www.keycloak.org/securing-apps/oidc-layers
  - https://www.keycloak.org/server/containers
  - https://github.com/panva/openid-client
---

# OIDC 单点登录：授权码、PKCE、state 与 nonce

<MechanismDiagram id="saas-auth-oidc-code-pkce" title="OIDC：授权跳转与后端换码" />

**读图：** 左列是RP为当前浏览器创建一次性事务，保存state、nonce和verifier；跳转只带challenge等授权参数，不交出verifier或访问令牌。右列IdP完成认证后返回授权码，RP先关联并原子消费正确事务，再由成熟OIDC库带verifier换码、验证ID token与nonce。最后建立新应用会话并回站内允许地址。箭头不是在浏览器和API间传ID token，资源服务器另验面向orders-api的access token。

## SSO 解决什么，不解决什么

用户已经在企业身份中心登录，再打开订单工作台，希望直接进入自己的租户。这需要统一身份提供者 IdP 与业务登录客户端 RP 协作；给多个系统复制同一个 JWT 密钥不等于标准 SSO。OAuth 2.0 建立受限访问授权，OIDC 在其上定义身份信息与登录验证。本课前置是 [全局 JWT 验证](./02-全局JWT验证与撤销.md)，重点是“怎么得到可信登录结果”，不是再次手写 JWT 解析。

RP 先知道允许的 issuer，通过 discovery 获取授权、token、JWKS 等受信端点，并校验返回的 issuer 与配置一致。不能接收用户随意提供的 discovery URL，否则会引入信任根漂移和服务端请求风险。多个企业 IdP 应先经过管理员登记，每份 issuer 有独立客户端配置、密钥缓存与账号映射。

ID token 是授权服务对登录客户端作出的认证声明，验证其签名、issuer、audience、过期与请求关联；`aud` 面向 `orders-web`。access token 是发给资源服务器的访问凭证，本课程让其 `aud` 包含 `orders-api`。订单 API 不消费网页登录用途的 ID token。登录结果里的 email 可能改名、别名或未验证，账号主键优先使用受信 `(iss, sub)` 映射，再按明确流程绑定内部用户。

## 三种随机值各保护哪条关系

`state` 把授权响应关联到同一浏览器发起的那次登录事务，防登录 CSRF 和响应串线。`code_verifier` 是每次登录临时生成的秘密，浏览器跳往授权端点只带其 S256 派生的 `code_challenge`；换码时客户端提交 verifier，授权服务确认它与原 challenge 相符。它降低授权码被截获后由另一方兑换的风险，不能代替客户端机密或所有 CSRF 检查。

`nonce` 进入认证请求并在 ID token 中返回，客户端校验它与本次事务一致，防认证结果被错误重放或混入。三者不可用用户编号、时间戳、固定字符串替代，也不要复用到多次登录。成熟库生成与校验这些值；应用负责把它们保存到正确浏览器事务、设置过期并防止并发消费。多标签可有多个事务，不能用一个全局 `currentState`。

`returnTo` 是另一个业务字段。它只允许站内已登记路径，例如 `/orders`，不从回调参数接受任意 `https://...`。`state` 校验通过也不能让攻击者控制跳转目的地；把外部 URL 放进已签名 state 仍可能形成开放重定向。认证与跳转白名单是两层检查。

## 本地 Keycloak 配置步骤

以下为独立接入实验，不是配套三栈 fixture 已联调声明。2026-12-07 核验时 Keycloak 官方 release 为 `26.8.2`，可固定该版本。先准备 Docker，并在本地 PowerShell 环境设置临时管理员用户名和随机密码，再执行：

```powershell
docker run --rm --name orders-idp -p 127.0.0.1:8080:8080 `
  -e KC_BOOTSTRAP_ADMIN_USERNAME -e KC_BOOTSTRAP_ADMIN_PASSWORD `
  quay.io/keycloak/keycloak:26.8.2 start-dev
```

`start-dev` 仅限本机学习，不作为生产 TLS、数据库或集群配置。管理员凭据只存在本地环境，不写进文章、仓库或命令输出。打开管理界面后按以下顺序配置：

1. 建 realm `orders-lab`，issuer 应为 `http://127.0.0.1:8080/realms/orders-lab`。不要混用 `localhost` 和 `127.0.0.1`，issuer、Cookie 与回调来源都会受影响。
2. 建 OIDC 客户端 `orders-web`：客户端认证开启，Standard Flow 开启，关闭不需要的 Implicit、Direct Access Grants；启用或要求 PKCE `S256`。客户端 secret 仅放 BFF 服务端配置。
3. 精确登记回调 `http://127.0.0.1:4300/auth/callback`，登记必要的退出返回地址和 Web Origin，不用宽泛 `*` 覆盖所有子路径。生产改为登记的 HTTPS 地址。
4. 建资源受众 `orders-api`，通过客户端作用域/Audience mapper 让授予该应用的 access token 包含该受众。ID token 仍面向 `orders-web`，不要为了让 API 接受而把其 audience 校验关闭。
5. 建实验用户；内部数据库显式把该用户 `(iss, sub)` 映射到 `buyer-a`，再创建 `tenant-a` 的 active membership。IdP 创建账号不自动获得任意租户权限。

先读取 discovery 的 `issuer/authorization_endpoint/token_endpoint/jwks_uri`，逐项核对，不打印其中换回的 token。JWKS 验证在第 2 课，服务端授权在第 5 至 8 课。IdP 的角色、OAuth scope 和本系统数据库角色可以映射，但必须有可信配置，不能靠名称相同自动等价。

## 用成熟 OIDC 客户端表达完整接线

独立 BFF 目录安装 `npm install --save-exact openid-client@6.9.1`，Node 24 使用 ESM。下面是请求伪代码，`transactions/sessions/redirect` 是你选择的 Web 框架与存储适配器，尚未提供完整 HTTP 服务，不能复制后声称生产 SSO 已实现。协议计算和 ID token 验证交给库，不解析 token 字符串自己比较字段。

```js
import * as oidc from 'openid-client';

const config = await oidc.discovery(
  new URL(process.env.OIDC_ISSUER),
  'orders-web',
  process.env.OIDC_CLIENT_SECRET,
);
const redirectUri = 'https://orders.example.test/auth/callback';

async function beginLogin(browserSessionId) {
  const verifier = oidc.randomPKCECodeVerifier();
  const state = oidc.randomState();
  const nonce = oidc.randomNonce();
  await transactions.create(browserSessionId, {
    state, nonce, verifier, expiresInSeconds: 300, returnTo: '/orders',
  });
  return oidc.buildAuthorizationUrl(config, {
    response_type: 'code', redirect_uri: redirectUri, scope: 'openid profile',
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256', state, nonce,
  });
}

async function completeLogin(browserSessionId, callbackUrl) {
  // 必须按浏览器事务查询并原子消费，拒绝缺失、过期与重复回调。
  const tx = await transactions.takeOnce(browserSessionId, callbackUrl.searchParams.get('state'));
  if (!tx) throw new Error('login_transaction_invalid');
  const tokens = await oidc.authorizationCodeGrant(config, callbackUrl, {
    pkceCodeVerifier: tx.verifier,
    expectedState: tx.state,
    expectedNonce: tx.nonce,
    idTokenExpected: true,
  });
  const identity = tokens.claims(); // 已由OIDC库验证的ID token声明
  if (!identity?.sub) throw new Error('identity_missing');
  const user = await users.findByIssuerSubject(config.serverMetadata().issuer, identity.sub);
  if (!user?.active) throw new Error('account_not_allowed');
  await sessions.establishNewId(browserSessionId, user.id, tokens);
  return tx.returnTo; // 已登记的站内路径；重建会话ID，防会话固定。
}
```

实际 callback URL 必须由固定公开 Origin 与请求路径构造；反向代理的任意 `Host/X-Forwarded-Host` 不能直接成为可信地址。库默认要求安全传输；本机 HTTP Keycloak 实验若需放行，按所锁版本官方 `allowInsecureRequests` 接口只对固定回环 issuer 配置，生产不可沿用。不要为“方便本地”关闭 state、nonce、PKCE 或签名验证。

授权码按标准可能短暂出现在回调 URL，它不是可长期使用的 access token，但同样要从代理和应用日志中脱敏；换码后立刻用 303 跳到干净站内地址，页面不加载第三方资源，配置合适 Referrer-Policy 和 no-store。access/refresh/ID token 不写进 URL 或日志，认证返回对象也不直接交给页面 JSON。token endpoint 使用后端通道，登录事务的 Cookie 与存储需防 CSRF、固定会话和重复消费。

## 三栈的实际组合方式

Node 可把上面的库适配到 `GET /auth/login` 与固定 callback；Nest 用 Controller 接入口、Service 持有 OIDC 配置和事务存储，全局 Guard 明确豁免这两个认证入口，其余仍验证应用会话或 API Bearer。Python 可采用 Authlib 的 OIDC 客户端或经过验证的框架集成，不把 PyJWT 单独当作完整授权码客户端。三个实现不一定都要各自当 RP；常见部署是一个 BFF/RP 登录，三个订单 API 作为同一受众下的资源服务器验证 access token。

## 失败案例与验收

调换两个浏览器的 state 应拒绝，错 nonce 应拒绝，重复 callback 不再建第二条会话，错 redirect URI 应由 IdP 或客户端拒绝。合法登录后，拿 ID token 调订单 API 必须失败；access token audience 错误也失败。篡改 `returnTo` 只能回到默认站内页，不能跳攻击域名。IdP 无响应时显示可恢复错误，不能退化为相信用户名表单。

验收要记录 discovery、实际回调地址、所用客户端类型、PKCE/state/nonce 负例和订单 API 的 audience 负例。仅通过 fixture issuer 测试时，报告“测试 issuer 验证链通过”，真实 Keycloak 接入完成后再单列浏览器登录证据。

官方资料核验日为 2026-12-07。依据：[OIDC Core](https://openid.net/specs/openid-connect-core-1_0.html)、[Discovery](https://openid.net/specs/openid-connect-discovery-1_0.html)、[OAuth 安全建议](https://www.rfc-editor.org/rfc/rfc9700)、[Keycloak OIDC 端点](https://www.keycloak.org/securing-apps/oidc-layers)、[openid-client](https://github.com/panva/openid-client)。

[上一课：全局 JWT](./02-全局JWT验证与撤销.md) · [阶段目录](./index.md) · [下一课：单点退出与多端会话](./04-单点退出与多端会话.md)
