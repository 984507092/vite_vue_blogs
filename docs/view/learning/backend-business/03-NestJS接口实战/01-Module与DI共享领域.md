---
title: "Module 与 DI：把同一个订单领域接到 NestJS"
description: "在SaaS订单真实应用中解释Module 与 DI，包含运行实验、失败路径和工程边界。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 1
date: 2026-12-07
sources:
  - https://docs.nestjs.com/modules
  - https://docs.nestjs.com/fundamentals/custom-providers
  - https://docs.nestjs.com/fundamentals/dependency-injection
---

# Module 与 DI：把同一个订单领域接到 NestJS

<MechanismDiagram id="saas-nest-dependency-ownership" title="Nest容器与共享领域的对象图" />

**读图：** Module注册Controller、Service、全局Guard和value provider。左列箭头向下表示Controller依赖Service，Service通过DOMAIN令牌取得共享领域，领域持有SQLite连接；右侧Guard通过注入获得SECRET及同一DOMAIN。图中的箭头描述依赖，不代表HTTP请求先执行Controller。数据库由启动代码创建并在关闭应用后释放，当前用户始终作为方法参数传递。

本课目标是解释Module如何声明依赖关系，DI容器如何创建Controller与Service，以及为什么换HTTP框架不应重写库存规则。前置是Node阶段的协议与事务，或已理解[Nest的Module配置](../../nest/09-HTTP框架与模块基础/15-Module配置关系.md)。实验包下载：[SaaS订单完整代码](/learning/saas-orders-lab.zip)。在包根目录执行 `npm ci --ignore-scripts`、`npm run setup`、`npm run build`，再 `npm run start:nest`，默认端口3521。

## 对象图比装饰器名字更重要

一次订单请求先命中OrdersController，Controller调用OrdersService，Service调用共享domain。构造Controller需要Service，构造Service需要DOMAIN，创建认证Guard也需要DOMAIN与SECRET。Module把这些依赖交给容器解析。装饰器没有自己打开数据库；数据库由启动代码创建，再作为value provider交给容器，明确了一份连接由谁持有、谁负责关闭。

项目 `nest/app.ts` 定义动态模块对象，其中controllers注册订单和健康入口，providers注册共享领域、密钥、Service与三个全局Guard。`@Injectable` 让类参与依赖元数据，`@Inject(DOMAIN)` 明确指定注入令牌。TypeScript类型会被擦除，接口本身不存在于运行时，所以不能写“注入Domain接口”并期待容器自动找到实现；这里用固定字符串作为令牌，且只在当前模块里注册一次，避免命名碰撞。

当前是单进程单应用级依赖，domain持有一个SQLite连接。默认provider单例意味着多个HTTP请求共享这个实例，不能把当前用户放到Service字段里，否则请求交错时会相互覆盖。身份通过方法参数传入，数据库查询也显式带tenant。单例便于管理连接，不等于数据可以跨租户共享读取。

## 为什么共享业务用 CommonJS

Node入口与Nest编译结果都使用CommonJS，因此通过 `require('../shared/domain.cjs')` 加载同一个实现。TS源码位于nest目录，编译到dist后仍可通过相同的上一级路径找到shared，下载包必须保留这两个同级目录。它是一种为教学减少重复的明确选择，不是说现代Nest只能使用CommonJS。若迁移ESM，要一起调整package、tsconfig、导入扩展名与运行器，不能只改一个import。

共享领域没有依赖Nest装饰器、Request或Response；它接收principal、输入与键，返回普通对象或抛AppError。Node和Nest都在最外层把错误映射为HTTP。由此测试可以直接调用领域观察库存，也可以启动两套入口检验协议一致。代码复用真正节省的是“不变量只写一次”，并非把所有层挤进一个大Controller。

## 可运行实验：容器创建真实应用

先执行 `npm run build`，再将下面JS保存为 `lesson.cjs` 运行 `node lesson.cjs`。调用已编译的应用工厂，不需要全局Nest CLI，也不需要数据库外部服务。

```js
const { createApplication, createDomain } = require('./dist/app.js');
const { issueToken } = require('./shared/auth.cjs');
async function main() {
  const domain = createDomain(':memory:');
  const secret = 'lesson-only-' + 'n'.repeat(48);
  const app = await createApplication({ domain, secret });
  try {
    await app.listen(0, '127.0.0.1');
    const base = await app.getUrl();
    const response = await fetch(base + '/api/v1/orders', {
      headers: {
        authorization: 'Bearer ' + issueToken('buyer-a', secret),
        'x-tenant-id': 'tenant-a'
      }
    });
    console.log(response.status, (await response.json()).data.total);
  } finally { await app.close(); domain.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
```

预期 `200 0`。构造过程中容器已把DOMAIN传给Service与Guard，HTTP调用又从Service走到数据库，所以这比“new一个Controller”覆盖更多连接问题。`app.close` 关闭HTTP应用，`domain.close` 释放由外部工厂创建的数据库；两者的所有权是分开的。在本项目中app工厂不擅自销毁调用者传入的domain，测试可以在关闭后检查或统一清理。

## 替换实现时哪些能力必须相同

value provider适合本例现成连接；工厂provider适合先读取配置再建立依赖；class provider适合由容器构造实现。若换成PostgreSQL异步存储，Service签名与Controller等待方式也需要改，不是注册另一值就能自动把同步代码变成非阻塞。还应保留事务、幂等、tenant、owner、版本和错误语义，不能只验证相同方法名存在。

依赖报错常见于：令牌字符串拼错、provider没进入当前模块可见范围、把仅存在于类型系统的interface当令牌、编译目录破坏相对路径。先看构造器第几个参数无法解析，再对照providers；不要为绕过错误把Service全部手工new，最终会失去容器管理和可替换性。若出现MODULE_NOT_FOUND且指向shared，检查运行目录中的dist与shared是否仍为同级，而不是反复安装Nest。

本项目没有request scope provider、循环依赖或自动repository生成。以后按业务拆Module时应通过imports/exports公开需要的能力，避免把每个模块都设为全局。对于本例规模，一个显式动态模块足以说明对象图；读者应理解其简化范围，而不是据此把大型SaaS全部写进单Module。

## providers注册的实际对象图

这是createApplication内部的模块配置摘录。两个useValue把外部创建的资源交给容器，OrdersService由容器构造，APP_GUARD依声明顺序建立全局守卫。此处没有用全局变量保存用户，所有请求上下文都通过参数进入共享领域。

```ts
// source: nest/app.ts
  const module = { module: AppModule, controllers: [OrdersController, HealthController, AuthController], providers: [
    { provide: LOGIN, useValue: loginCore }, AuthService,
    { provide: DOMAIN, useValue: options.domain }, { provide: SECRET, useValue: options.secret }, OrdersService,
    { provide: APP_GUARD, useClass: AuthenticationGuard }, { provide: APP_GUARD, useClass: PermissionGuard }, { provide: APP_GUARD, useClass: JsonBodyGuard }
  ] };
```

## 练习与验收

在应用工厂传入同一个domain启动两份应用，分别读取列表并确认租户隔离仍有效；再创建不同domain观察数据互不相通。绘制Controller→Service→DOMAIN的依赖箭头，标出SECRET只被认证Guard使用。验收时能解释“谁构造”“谁共享”“谁关闭”，并指认业务规则没有进入Controller。生产SSO、Redis和真实MQ此时仍未接入，启动成功只证明当前本地依赖图成立。


---

[本阶段索引](./index.md) · [课程总览](../index.md) · [前一阶段：Node接口](../02-Node接口实战/index.md) · [下一课](./02-DTO与全局验证.md)

