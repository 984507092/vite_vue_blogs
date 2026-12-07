---
title: "Provider 与依赖注入"
description: "理解容器如何用运行时 token 查找实例，并按真实边界替换依赖。"
track: fullstack
stage: "04-后端服务开发"
order: 4
date: 2026-12-07
sources:
  - https://docs.nestjs.com/providers
  - https://docs.nestjs.com/fundamentals/custom-providers
  - https://docs.nestjs.com/fundamentals/injection-scopes
---

# Provider 与依赖注入

<MechanismDiagram id="nest-injection-scope" title="Nest scope：实例按应用、请求还是消费者复用" />

**读图：** 同一注册关系下，上行 DEFAULT 的实例供多个消费者复用；中行 REQUEST 按请求上下文分开，同请求的消费者可复用同一个实例；下行 TRANSIENT 为不同消费者提供专属实例。横向箭头表示注入持有，不是每调用一次方法就创建一次。请求作用域依赖可能使依赖它的消费者也按请求解析，而注入瞬态服务不会自动把单例消费者变成请求作用域。

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

依赖注入表示对象由外部获得协作者，而不是自己查找或创建全部资源。Nest 容器把 Provider token 映射到实例，再根据构造参数连接依赖图。前置是模块的 providers 与 exports 已理解；这节进一步回答“注入时究竟查找什么”，而不仅是给类加 `@Injectable`。

## 类型与运行时标识不是同一件事

具体类可以作为运行时 token。TypeScript 的 interface 在编译后消失，因此仅写 `constructor(repo: TaskRepo)` 不会凭空告诉 Nest 使用哪个仓储。需要一个不会消失的标识，例如类、字符串或 Symbol，再通过 `@Inject` 明确指向它。Symbol 能减少意外重名，但生产方和消费方必须导入同一个 Symbol 实例。

下面在实验副本替换 `src/main.ts` 后构建运行。它用固定时间验证 `useValue` 注入，不连接数据库，完整项目仍使用真实持久化仓储。

~~~typescript
import 'reflect-metadata';
import { Controller, Get, Inject, Injectable, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

const CLOCK = Symbol('CLOCK');
interface Clock { now(): string }

@Injectable()
class ReportService {
  constructor(@Inject(CLOCK) private readonly clock: Clock) {}
  snapshot() { return { generatedAt: this.clock.now() }; }
}
@Controller('report')
class ReportController {
  constructor(private readonly reports: ReportService) {}
  @Get()
  read() { return this.reports.snapshot(); }
}
@Module({
  controllers: [ReportController],
  providers: [ReportService, {
    provide: CLOCK,
    useValue: { now: () => '2026-12-07T00:00:00.000Z' },
  }],
})
class AppModule {}

async function main() {
  const app = await NestFactory.create(AppModule);
  await app.listen(3201, '127.0.0.1');
}
void main();
~~~

GET `http://127.0.0.1:3201/report`，预期每次得到相同的 `generatedAt`。将 `useValue` 的实现改成 `new Date().toISOString()` 后重新构建，请求就会反映真实时间，而 ReportService 不需要改变。这是替换能力的示范，不是把所有业务都抽象成空接口的理由。

## 创建策略与作用域

`useClass` 让容器创建指定类；`useValue` 提供已创建对象；`useFactory` 可根据配置或其他依赖创建资源；`useExisting` 给同一个实例增加别名。误用 `useClass` 代替 `useExisting` 可能创建两个对象，在缓存和连接池场景下差别很大。异步工厂还能让启动等待必要资源初始化。

默认 Provider 通常在应用容器内共享，并不表示在所有进程间共享。每个 Node 进程都有自己的实例。请求作用域会为请求创建实例，并可能沿依赖链传播，适合少数确实需要的场景；数据库连接不能因为有当前用户信息，就每次请求重新建立。把 actor 作为方法参数传给仓储往往更直观。

完整项目把不可变配置注册为 `LAB_CONFIG`，仓储在容器创建时打开 SQLite，在应用关闭时释放。Service 通过构造器获得仓储，Controller 获得 Service。调用链不依赖随处可变的“当前用户”单例，因此并发请求不会因为共享变量覆盖身份而互相串数据。

注入本身不会验证协作者行为。把真实仓储换成内存对象后，测试只能证明消费者如何使用契约，无法证明文件已落盘、事务已回滚或数据库约束生效。因此替换依赖要注明实验目的，并保留一个走真实存储的应用测试，避免把可替换性误当成正确性的证明。

## 排查与验收

遇到无法解析依赖，先检查 token 是否相同，再看提供者所在模块是否导出、消费者是否导入。不要第一步就改成全局模块或手动 `new Service()`；前者会扩大依赖，后者会绕开容器管理的配置与关闭流程。构造函数里启动无限循环，也会让初始化和测试无法控制。

验收时将 CLOCK 换成两个不同实现，保持调用服务不变；再解释为何 interface 不能直接充当 token。最后指出完整项目每个共享实例的所有者、创建点与释放点，并说明多进程部署时哪些状态必须进入数据库。

## 官方参考

[Provider](https://docs.nestjs.com/providers)、[自定义 Provider](https://docs.nestjs.com/fundamentals/custom-providers) 与[作用域](https://docs.nestjs.com/fundamentals/injection-scopes) 分别说明实例注册、创建策略和生命周期。

[课程目录](./index.md) · [下一课：DTO 与 ValidationPipe](./05-DTO与ValidationPipe.md)
