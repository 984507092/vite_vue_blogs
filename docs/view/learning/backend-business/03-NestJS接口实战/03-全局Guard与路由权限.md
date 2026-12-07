---
title: "全局 Guard 与路由权限：把认证、能力和数据范围串起来"
description: "在SaaS订单真实应用中解释全局 Guard 与路由权限，包含运行实验、失败路径和工程边界。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 3
date: 2026-12-07
sources:
  - https://docs.nestjs.com/guards
  - https://docs.nestjs.com/security/authorization
  - https://docs.nestjs.com/faq/request-lifecycle
---

# 全局 Guard 与路由权限：把认证、能力和数据范围串起来

<MechanismDiagram id="saas-http-request-boundaries" title="订单请求的验证边界" />

**读图：** 沿左列向下读取一次受保护请求：先验证Bearer，再由SQLite成员关系确定tenant和角色，随后判断路由能力，读取有限JSON并验证结构，最后调用领域。右列展示拒绝和完成出口。认证或输入通过不意味着拥有对象，Service之后仍需检查归属、状态和版本；Nest的正文读取顺序是本项目关闭默认parser后的明确选择。

本课目标是理解Guard为什么能在Controller前拒绝请求、元数据如何表达路由意图，以及为什么Guard通过后领域仍需检查。前置是认证和DTO。源码集中在 `nest/app.ts` 的AuthenticationGuard、PermissionGuard、JsonBodyGuard、Public与Permission装饰器，数据库membership和资源范围位于 `shared/domain.cjs`。应用使用APP_GUARD注册，确保Guard本身也能通过DI拿到DOMAIN与SECRET。

## 三个判断必须按依赖顺序执行

AuthenticationGuard先读取Public元数据，健康GET与[login POST](./00-从零编写login接口.md)明确例外；login另走用户名密码验证，其余请求验证Bearer并调用domain.resolvePrincipal。这个方法从SQLite的memberships表读取subject、tenant、role和active。只有成员关系存在且active=1才能生成当前上下文，客户端提交role和permissions没有决定权。PermissionGuard随后读取permission元数据，根据服务端角色对应的能力拒绝无权调用者。最后JsonBodyGuard读取有限JSON，之后才进入参数Pipe。

这里的顺序不是装饰器写在函数上方的视觉顺序，而是模块中APP_GUARD的注册顺序。身份是后续能力判断的输入，顺序反过来会得到未初始化principal。项目PermissionGuard对缺少权限元数据的受保护处理器采取拒绝，避免新增写路由忘记标记时静默放行。添加路由时必须有明确Public或Permission选择；对未知路由Nest可能在命中处理器前返回404，不应把未知路径行为当权限绕过。

`SetMetadata` 只是给类或函数挂配置，真正执行校验的是Guard。Reflector使用 `getAllAndOverride` 优先读取方法、再读取类上的配置。把Public误放到Controller类上会影响其全部方法，因此健康Controller独立存在，订单Controller每条方法明确标记权限。装饰器不是签名的令牌，也不自动完成SQL过滤。

## Guard通过不代表拥有这张订单

买家有orders:read能力，但只能读取所选tenant中buyerId等于自身的订单。仓管有orders:ship能力，但仍只能发货本tenant已付款且版本匹配的订单。资源与状态在Service调用领域后检查，因为Guard只知道路由和身份，并没有业务事务中的稳定记录。若把订单查询全写进Guard，Controller后面又重新读取，很容易出现重复查询和过期判断。

写事务内再次读取membership，是为了防止请求通过Guard后成员被撤销、随后仍用旧principal完成写入。领域authorize根据sub和tenant重查数据库，不相信principal里可被构造的role或permissions。测试直接把买家的role改成warehouse仍403，并测试active=0后旧principal不能读/取消。读操作也每次重查；当前没有跨进程权限缓存，因此撤销不依赖缓存TTL。

这仍是简化RBAC：角色到权限为代码中的固定表，没有通用角色管理、权限配置界面或ABAC策略引擎。membership支持服务端撤销不等于已经实现完整企业IAM。生产接入IdP后仍要维护业务工作空间成员关系，不能把“公司账号登录成功”自动映射成所有SaaS租户成员。

## 可运行实验：同一个token在撤销后失效

以下JS在 `npm run build` 后保存为实验包根的 `lesson.cjs` 并运行。令牌仍有有效签名和时间，第二次请求却被拒绝，原因是成员关系已变化。

```js
const { createApplication, createDomain } = require('./dist/app.js');
const { issueToken } = require('./shared/auth.cjs');
async function main() {
  const domain = createDomain(':memory:');
  const secret = 'lesson-only-' + 'g'.repeat(48);
  const app = await createApplication({ domain, secret });
  try {
    await app.listen(0, '127.0.0.1');
    const url = await app.getUrl() + '/api/v1/orders';
    const headers = {
      authorization: 'Bearer ' + issueToken('buyer-a', secret),
      'x-tenant-id': 'tenant-a'
    };
    for (const active of [true, false, true]) {
      domain.setMembership('buyer-a', 'tenant-a', active);
      const response = await fetch(url, { headers });
      console.log(active, response.status);
      await response.arrayBuffer();
    }
  } finally { await app.close(); domain.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

预期 `true 200`、`false 403`、`true 200`。setMembership是测试/受信管理方法，没有HTTP路由，普通买家不能据此自行恢复成员关系。数据库初始化使用INSERT OR IGNORE，不覆盖已有active值，因此重启不会自动把已撤销记录重新激活。令牌过期则应401，与成员关系撤销的403分开处理。

## 失败排查与审计依据

所有入口401时先核对密钥、issuer、audience、过期和Bearer格式；只有某tenant403时检查membership；只有ship403时检查role对应能力；详情404时检查tenant和buyerId；ship409时检查状态与版本。按这个顺序排查能把身份失败和业务冲突区分开，而不是对所有错误重发token。

请求日志只输出随机requestId、方法、状态与耗时，不记录token。领域审计记录actor、动作和版本，只有事务提交时才存在。一次403可能没有领域审计，因为请求没有进入事务；如需记录被拒绝尝试，应通过单独受控安全日志扩展，不能伪装成已发生的订单业务事件。当前也没有外部日志平台联调。

## 两个授权Guard的真实实现

AuthenticationGuard通过DI访问数据库成员关系，PermissionGuard读取路由元数据。后一层没有查对象，因此资源归属必须继续由domain处理。getAllAndOverride的列表先方法后类，Public仅应在明确公共入口使用。

```ts
// source: nest/app.ts
@Injectable()
class AuthenticationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(SECRET) private readonly secret: string, @Inject(DOMAIN) private readonly domain: Domain) {}
  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const req = context.switchToHttp().getRequest<ScopedRequest>();
    req.principal = this.domain.resolvePrincipal(verifyBearer(req.headers.authorization, this.secret), req.headers['x-tenant-id']);
    return true;
  }
}
@Injectable()
class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])) return true;
    const permission = this.reflector.getAllAndOverride<string>(PERMISSION, [context.getHandler(), context.getClass()]);
    if (!permission) fail(403, 'FORBIDDEN', 'Route permission is not configured');
    assertPermission(context.switchToHttp().getRequest<ScopedRequest>().principal, permission);
    return true;
  }
}
```

## 练习与验收

分别发送无token、无membership、买家ship、他人详情和过期version请求，整理401/403/404/409的决定层。然后在副本实验中移除某方法的Permission，确认被拒绝；恢复配置后测试正常。最后通过领域方法伪造principal.role并观察仍按数据库角色授权。验收必须证明“忘记元数据时默认拒绝”和“旧上下文不能绕过撤销”，而不是只展示Guard文件存在。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [上一课](./02-DTO与全局验证.md) · [下一课](./04-Controller与Service事务边界.md)

