---
title: "全局Guard：useGlobalGuards与APP_GUARD"
description: "通过服务端教学凭据验证默认保护、公开入口与角色拒绝，说明DI、401和403及元数据边界。"
track: nest
stage: 09-HTTP框架与模块基础
order: 72
date: 2026-12-04
sources:
  - https://docs.nestjs.com/guards
  - https://docs.nestjs.com/security/authentication
---

# 全局Guard：useGlobalGuards与APP_GUARD

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

前置是Guard、Reflector与自定义元数据。目标是让默认路由受保护，仅显式公开的入口放行，并区分“未认证”和“认证后无权限”。全局Guard不是把角色字符串写进每个请求就算鉴权；身份必须来自服务端能够验证的证据，权限还要由实际策略判断。

本包新增的TeachingAccessPolicy为每个应用生成两项随机教学凭据，对应reader与admin。测试从容器取得凭据，仅供独立本机实验；没有登录、密码存储、过期刷新和撤销系统，不把它称为生产认证平台。客户端随意发送x-role:admin不会获得身份，这是必须明确验证的失败路径。

## 原理图解

Guard在拦截器与参数Pipe之前决定是否允许进入后续处理。公开元数据可显式跳过认证；其他路由先验证凭据，再读方法或类的角色要求。拒绝会进入Filter，业务处理器与Interceptor前置不会自动都运行。因此不要让只在Interceptor里做的关键审计成为唯一拒绝审计方案。

## 全局绑定与依赖来源

CredentialGuard构造依赖Reflector和TeachingAccessPolicy。module模式使用APP_GUARD，imperative模式用容器取得实例再绑定，两种都能保留注入。

```ts
{ provide: APP_GUARD, useExisting: CredentialGuard }
```

```ts
app.useGlobalGuards(app.get(CredentialGuard))
```

直接new CredentialGuard不自动获得这些依赖。@Global导出Guard类也不会使它自动保护HTTP；必须有全局绑定或UseGuards。APP_GUARD所在模块需要进入应用图，该机制全局于当前应用，不会传播到另一个Nest进程或任意外部服务。

## 真实判断链

包内通过统一键读取Public和AdminOnly元数据。Public表示有意公开，而不是凭证无效后默认放行；protected入口校验Bearer文本是否匹配应用内随机值，验证后才创建principal。reader访问admin得到403，无凭证或伪造头部得到401。缺少角色元数据只代表认证用户可进，不代表绕过认证。

控制器上的资源级授权仍需独立检查。某人是admin不一定能访问所有租户数据，某个合法id也不表示归属正确。全局Guard可以建立共同认证入口，但无法替每个服务自动推断数据权限。不要在业务层重新相信正文里的owner来覆盖已经验证的主体。

## 完整实验

下载[实验包](/learning/http-frameworks-lab.zip)，`npm ci`、`npm run build`后执行`node lessons/lesson-21.mjs`。以下课例全文实际走HTTP与Nest处理链。

```js
import assert from 'node:assert/strict'
import { createGlobalApp, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const policy = app.get(TeachingAccessPolicy)
    assert.equal((await fetch(`${base}/global/health`)).status, 200)
    assert.equal((await fetch(`${base}/global/admin`, { headers: { 'x-role': 'admin' } })).status, 401)
    const request = role => fetch(`${base}/global/admin`, { headers: { authorization: `Bearer ${policy.credentialFor(role)}` } })
    assert.equal((await request('reader')).status, 403)
    assert.equal((await request('admin')).status, 200)
    console.log(mode, 'public / unauthorized / forbidden / allowed paths verified')
  } finally { await app.close() }
}
```

预期两模式各自得到200、401、403、200。公开健康入口也会经过其他已绑定增强器，Public只影响这个Guard，不是关闭整个请求链。实际公开响应与错误响应有不同外层，状态和值都应按契约检查，不能只判断fetch有没有抛错。

## 故障与练习验收

若所有路由变公开，检查是否把缺元数据误写成true；若认证失败仍进处理器，检查是否忘记await异步验证或只返回了一个总为真的对象。Guard可以返回boolean、Promise或Observable，但其中实际判断必须正确，类型可接受不等于身份有效。

组合多个Guard时明确每项责任与顺序，不依靠某一处异常替代另一个入口的鉴权。WebSocket、RPC与混合应用的全局注册范围需要单独核对，本实验仅HTTP。日志不要输出Bearer值，测试取得凭据的能力也不应变成线上公开调试端点。

练习为一个需要登录但不要求admin的入口写预期矩阵，再制造过期或撤销需求时指出当前随机表没有实现哪些能力。验收包括两模式四条真实路径、伪造角色被拒绝和具体公开声明，能解释401、403和资源授权的差别。参考：[Nest Guards](https://docs.nestjs.com/guards)。

[上一课](./20-全局Pipe.md) · [下一课](./22-全局Filter.md) · [阶段目录](./index.md)
