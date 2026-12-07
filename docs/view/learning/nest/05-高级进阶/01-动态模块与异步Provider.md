---
title: "动态模块与异步 Provider"
description: "区分模块元数据与实例初始化，用异步工厂等待依赖就绪。"
track: "NestJS"
stage: "05-高级进阶"
order: 25
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/async-providers.md
---

# 动态模块与异步 Provider

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 目标、前置和场景

前置是Module、Provider和配置。基础模块把依赖写在装饰器数组里，实际项目常需要数据库地址、模型模式或异步资源初始化。本课学习动态模块和异步工厂：先把资源初始化完成，再让依赖者获得一个可用实例，避免Controller首次请求才发现配置错误。

动态模块不是运行时随意改变整个依赖图，而是在应用创建时返回一份由参数决定的模块描述。register、forRoot和forFeature是常见命名惯例，真正行为来自返回的DynamicModule。不要看到一个方法叫forRoot就认为它天然全局或自动单例，isGlobal、exports与注册位置仍需明示。

## 可运行的异步工厂

在独立Nest练习副本替换src/main.ts：

```ts
import 'reflect-metadata';
import {Controller,Get,Inject,Module} from '@nestjs/common';
import type {DynamicModule} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {setTimeout as delay} from 'node:timers/promises';
const CLIENT=Symbol('CLIENT');
interface Client{read():string}
@Module({})
class ClientModule{
  static register(label:string):DynamicModule{
    return {
      module:ClientModule,
      providers:[{
        provide:CLIENT,
        useFactory:async():Promise<Client>=>{
          await delay(30);
          return {read:()=>label};
        }
      }],
      exports:[CLIENT]
    };
  }
}
@Controller('resource')
class ResourceController{
  constructor(@Inject(CLIENT)private readonly client:Client){}
  @Get()
  read(){return {value:this.client.read()};}
}
@Module({imports:[ClientModule.register('已就绪')],controllers:[ResourceController]})
class AppModule{}
const app=await NestFactory.create(AppModule);
await app.listen(3401,'127.0.0.1');
```

npm run build后npm start，GET /resource应返回已就绪。delay只模拟资源初始化，不是数据库功能。将工厂改成抛Error，应用应在listen前失败，而不是创建一个undefined client继续接请求。容器会等待Promise解析后再构造依赖者，这就是异步provider的实际价值。

## inject数组和模块可见性

工厂若需要ConfigService，应在inject:[ConfigService]列出token，函数参数按同一顺序接收；只写TypeScript参数类型不会自动为普通函数工厂完成构造注入。工厂所在模块还要import提供配置的模块，或者使用明确的global模块。inject顺序错会把配置当客户端，往往在运行期才暴露。

exports公开的是token，不是工厂函数本身。调用方import动态模块后用@Inject(CLIENT)，interface在运行时仍被擦除，所以显式Symbol是必要的。Symbol需要从一个公共文件导出并复用，两个同名Symbol不是相同身份。

## AI项目如何组织

新AI项目MODEL和SETTINGS都是Symbol。应用入口根据环境创建FakeModel或ResponsesModel，再useValue提供MODEL；ModelProvider包装模型契约，ChatService与AgentService只依赖ModelProvider。切换fake/真实只改变组合位置，业务服务和工具权限不变。

若将来模型客户端需要异步握手，不应在service构造函数里启动未等待Promise；用async factory或明确初始化hook。初始化失败要阻止启动并关闭已创建资源，不能捕获后默默回落fake，否则用户以为真实AI在线，其实只在演示。测试模式由测试显式注入，生产模式由配置显式选择，二者不可混淆。

## 生命周期与容量边界

一个动态模块被多处不同参数导入，可能产生不同实例；数据库连接池与模型并发限制要确认究竟共享还是重复创建。把同一数据库provider复制到多个feature模块，会绕过你以为唯一的连接和锁。共享基础模块只导出需要能力，业务模块引用，不建立环。

异步初始化也需要截止时间。一个永远pending的工厂会让启动卡住，平台健康检查一直失败。为外部连接设置合理超时，输出不含密码的资源名称和request/boot关联信息，记录是初始化失败而非HTTP业务失败。

## 练习、调试与验收

给工厂增加非法空label校验，启动应立即失败；增加一个依赖CLIENT的service，再让Controller注入service，确认实例在首次请求前已准备好。删除exports或imports，观察Nest依赖错误，然后恢复，写出每个token所属模块。

验收能解释动态模块的返回对象、工厂的Promise、inject列表、exports和初始化失败策略。不要把“编译通过”当成资源就绪；要有真实请求成功和工厂失败时不监听的两组证据。

## 多个配置实例如何避免令牌冲突

当一个应用需要两个模型或两份数据库连接，同一个固定令牌会产生含糊映射。可以采用命名令牌与明确导出，调用方显式选择，或由一个路由策略服务管理多个实现；不要在每个消费者里读取环境决定连接。组合位置集中，才能审查哪些资源共享、哪些独立。

模块重复导入是否复用取决于框架模块身份与动态元数据，不能凭类名一样就假设只有一个连接。测试可以统计受控工厂创建次数，真实资源还需确认关闭全部实例。初始化开销和连接容量也应纳入设计，避免每个功能模块各建一池。

## 工厂失败的清理

如果先建了一个资源，再等待第二个失败，工厂必须关闭前者后继续抛错。容器只能管理已交给它的实例，构造一半的临时对象仍由工厂拥有。不要捕获后返回一个带错误字段的假客户端，让应用监听后每个请求再失败。

初始化日志说明资源名称、阶段和耗时，不包含完整连接字符串和密钥。等待有截止，失败有非成功退出，宿主可判断是否重启或告警。无限等待不比立即失败更稳健，反复重启也需要退避与根因调查。

## 与业务模块的分工

动态模块负责提供能力，业务用例负责何时使用与权限。把用户输入当动态配置每请求重新注册模块，会混淆应用生命周期与请求生命周期。租户连接选择如果确有需求，应有受权租户解析和受控连接管理，而不是让客户端直接传数据库地址。

练习设计两个命名只读客户端，用同一业务契约调用，确认参数和令牌一一对应；故意让第二个初始化失败，观察第一个清理。验收能解释可见性、实例数量、失败与关闭，知道动态并不意味着任意运行中重组。

## 继续学习

[上一课](../04-项目实战/06-项目验收与演进.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../05-高级进阶/02-生命周期与并发状态.md)

