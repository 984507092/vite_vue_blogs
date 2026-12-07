---
title: 全局Bearer与Depends公共例外
description: 校验教学JWT的签名和时效，理解FastAPI依赖缓存、受信签发与公共路由白名单。
track: backend-business
stage: 04-Python接口实战
order: 42
date: 2026-12-07
sources:
  - https://fastapi.tiangolo.com/tutorial/dependencies/global-dependencies/
  - https://www.rfc-editor.org/rfc/rfc8725
---

# 全局Bearer与Depends公共例外

<MechanismDiagram id="saas-python-dependency-scope" title="FastAPI依赖：身份、租户选择、动作与资源查询" />

**读图：** 左列从已注册业务路由的共同Bearer依赖开始，验签与声明得到可信sub，再把租户选择器和sub交给成员/权限依赖；受限SQL最后同时限定tenant与必要的buyer。右列精确公开GET health与POST login；login自行验证密码建立身份，订单错误分支在不同关口拒绝。箭头是请求中授权证据的建立，不是把HTTP头转成可信成员；同一请求依赖结果可缓存，写Service仍在事务中再次检查授权。正文尺寸等网络门禁可先于这条业务链拒绝。

## 学习目标与前置

完成上一课服务启动后，本课建立“谁在发请求”的证据。你将看到无凭证、过期和篡改令牌如何得到401，解释Bearer解析、签名验证和业务授权为何分开。前置是HTTP头、依赖注入、字节及摘要；不要求先接入真实SSO。本项目的本地教学签发器可以完整验证签名流程，却不能被叫作企业IdP。

## 全局依赖管已注册业务入口

`FastAPI(dependencies=[Depends(authenticate)])` 为已注册路由建立共同依赖。订单路由再依赖 `actor`，后者使用同一个authenticate获取主体。FastAPI默认会在一次请求内复用同一依赖结果，避免因为依赖图多次出现就重复执行同一项；缓存范围是本次请求，不是跨用户的全局currentUser。

项目公共例外是两个精确二元组：`("GET", "/health")` 与 `("POST", "/api/v1/auth/login")`。login在有效密码后建立身份，不能要求用户先有token；具体逐文件实现见[00登录课](./00-从零编写login接口.md)。例外不是前缀 `/health-anything` 或全部 `/api/v1/auth`，也不是只看路径忽略方法。docs、redoc和openapi在本教学进程关闭，以免误以为它们继承业务路由相同边界。未知路由由路由层返回404；全局路由依赖不是全站网络防火墙，也不意味着每个未注册路径都应先401。

`HTTPBearer(auto_error=False)` 只帮助读取scheme和credential，不负责验证签名。authenticate选择明确401错误并附 `WWW-Authenticate: Bearer`，随后调用 `verify_token`。生产服务还应有受信TLS入口、访问日志、速率与尺寸预算，这里不把一个Depends写成全部安全能力。

## 验证的是完整签名和声明

fixture令牌固定HS256，头部必须与允许的alg/typ完全匹配；服务不接受令牌自己决定算法，更不会把JWT payload解码成功当认证成功。签名覆盖编码后的header和payload，以 `hmac.compare_digest` 比较；base64url采用规范表示，JSON拒绝重复键，避免同一声明被两层解析成不同值。

签名有效后，header和payload的字节还必须严格按UTF-8解码，再交给JSON解析器。Python的 `json.loads(bytes)` 会自动识别UTF-16/32，直接使用会扩大JWT允许的编码范围；所以实现显式 `.decode("utf-8", errors="strict")`。顺序不能倒成“先解码重编码，再验签”，因为那已改变原始signing input。回归测试分别给header或payload使用UTF-16/32，HMAC仍正确，也必须401；这与拒绝错误密钥是不同的负例。

验签后检查固定issuer与audience、整数iat/exp、未到期及合理签发时刻，最后读取sub。token不携带可信角色或租户成员关系，权限每次查数据库。JWT是有签名的可读载荷，编码不是加密；不要放订单正文、口令或长期秘密。签名键泄露则攻击者可以造任意主体，所以CLI和状态目录本身是受信开发环境的边界。

下面完整离线实验不接触服务和个人数据，保存 `token_demo.py`：

```python
from app.errors import DomainError
from app.security import issue_token, verify_token

secret = b"independent-lesson-signing-key-at-least-32"
good = issue_token("buyer-a", secret, now=1000, ttl=30)
assert verify_token(good, secret, now=1001) == "buyer-a"
cases = [
    (good, secret, 1030),
    (good, b"another-independent-signing-key-at-least-32", 1001),
    (issue_token("buyer-a", secret, now=1000, audience="another-api"), secret, 1001),
]
for token, key, now in cases:
    try:
        verify_token(token, key, now=now)
    except DomainError as error:
        assert error.status == 401
        print(error.code)
    else:
        raise AssertionError("untrusted token accepted")
print("valid identity and three rejection paths verified")
```

执行 `uv run --frozen python token_demo.py`。预期三次UNAUTHORIZED和最后成功说明；固定测试时间让到期判断可重复，不依赖睡眠。`exp == now` 已过期，错误不会泄露实际秘密、签名或整个payload。

## 本地签发与真实SSO的差别

`uv run --frozen python -m app.cli init` 通过安全随机数创建本地秘密和演示密码，已有文件与散列不覆盖。POST login先查账号、scrypt验证密码后签发600秒token；不会仅输入任意sub就成功。`token buyer-a` 则只有拥有本机目录访问权的人才能运行，保留为受信测试工具。CLI使用系统用户权限，不能把它开放为模型任意工具、Web管理按钮或普通用户支付能力。

真实OIDC Authorization Code + PKCE还需要可信issuer发现、state/nonce、授权码交换、JWKS轮换、audience及token用途验证。ID token用于客户端确认登录上下文，不能无条件代替API access token；本项目未跑这些流程。它也没有刷新、会话登出、令牌撤销表和密钥轮换服务。数据库把用户active设零或删除membership可使后续业务授权失败，却不是让旧token密码学签名失效。

## 故障、练习与验收

先访问公共health，再不带头部访问订单集合，确认分别200和401；用错误密钥、错误audience、过期和修改sub的token重试。签名错时不要回显token来排障，也不要把“Bearer”前缀正确当身份有效。若HTTP401与离线验证不一致，核对CLI和API使用的秘密路径、当前进程及系统时钟。

验收记录真实HTTP结果及离线负例，能明确指出哪段只解析scheme、哪段验签、哪段验证声明。再解释为何拿到buyer-a身份仍不能选择tenant-b，公共例外为何要精确方法和路径。下一课把身份与成员关系、RBAC和资源查询连接起来。

[上一课](./01-APIRouter路由与请求校验.md) · [阶段目录](./index.md) · [下一课：租户与资源权限](./03-租户成员与RBAC资源权限.md)

