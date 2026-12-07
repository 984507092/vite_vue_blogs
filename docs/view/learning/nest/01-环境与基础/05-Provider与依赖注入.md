---
title: "Provider 与依赖注入"
description: "让容器创建和共享服务，理解token、作用域与显式注入。"
track: "NestJS"
stage: "01-环境与基础"
order: 5
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/custom-providers.md
---

# Provider 与依赖注入

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 本课目标

已经有控制器后，本课把数据操作移入服务，并理解依赖注入如何减少耦合。容器根据token寻找provider，创建实例后注入构造函数。默认provider通常在应用中共享，不能把某个请求的当前用户保存在单例字段中。

@Injectable并不让一个类自动出现在所有模块；模块必须注册或导入导出的provider。不要通过在控制器里new服务绕过容器，这会跳过配置和生命周期管理。

## 完整运行实验

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { Body, Controller, Get, Inject, Injectable, Module, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

const PREFIX='NOTE_PREFIX';
@Injectable()
class NotesService {
  private readonly titles: string[]=[];
  constructor(@Inject(PREFIX) private readonly prefix: string) {}
  add(title: string) {
    this.titles.push(this.prefix+title);
    return {title:this.titles.at(-1)};
  }
  list() { return [...this.titles]; }
}
@Controller('notes')
class NotesController {
  constructor(private readonly notes: NotesService) {}
  @Post()
  add(@Body() input: {title:string}) { return this.notes.add(input.title); }
  @Get()
  list() { return this.notes.list(); }
}
@Module({
  controllers:[NotesController],
  providers:[NotesService,{provide:PREFIX,useValue:'学习：'}]
})
class AppModule {}
const app=await NestFactory.create(AppModule);
await app.listen(3200,'127.0.0.1');
```

运行 `npm run build`、`npm start`。PowerShell发送POST正文 `{"title":"DI"}` 到/notes，再GET，应看到“学习：DI”。这个数组明确是内存实验，退出就消失；Body类型也尚未运行校验，下一阶段会修正。

## 三种常用provider

useValue提供现成值，适合配置或测试替身；useClass选择实现类；useFactory通过函数组装依赖，异步工厂可等待资源初始化。对于接口类型，使用Symbol或字符串token加@Inject，而不是希望被擦除的interface自动存在。

默认单例适合无请求状态的服务和数据库连接。请求作用域有额外创建成本，不应为了“安全”全部改成request scope；把用户id作为方法参数传入通常更清楚。测试可overrideProvider替换真正的外部服务，但数据库持久化仍应有真实集成测试。

## 练习与验收

将PREFIX换成Symbol，并在provider和@Inject使用同一个导出常量，输出应不变。故意使用不同Symbol，观察依赖找不到后恢复。验收能说明token的身份、实例是谁创建的、为什么单例里不能存currentUser。

## 容器如何找到一个依赖

提供者注册把令牌映射到创建方式，构造函数声明需要哪些令牌，容器据此建立依赖图并按顺序创建。类令牌使用构造函数身份，字符串或符号令牌用于接口与配置。两个名称相同的符号仍是不同对象，所以必须从同一文件导出复用；错误通常表现为无法解析而非类型编译失败。

注册可注入标记与模块可见性是两件事。带标记的类没有注册仍不会被管理，另一个模块内部注册但未导出也不可直接使用。把同一个类在多个模块重复提供，可能创建多份实例；数据库和会话仓库若本应共享，这种重复会引入难查状态分叉。

容器创建不意味着所有字段可随意共享。默认单例适合无请求状态服务、连接与受控缓存，当前用户、当前答案和响应对象应属于方法局部或明确会话记录。跨等待期间其他请求会运行，因此共享字段污染是真实并发问题，不因单线程消失。

## 三种提供方式的实际区别

现成值适合不可变配置、已经创建的客户端或测试替身；类映射适合按契约选择实现；工厂适合组合多个依赖或异步初始化。工厂参数通过显式注入列表按顺序提供，不会因为参数写了类型就自动知道普通函数需要什么。异步工厂失败应阻止依赖者创建，不能返回一个半初始化对象。

手动创建一个纯算法对象可以合理，但手动创建需要容器依赖和生命周期的服务会绕过管理。不要为了修注入错误在控制器里临时新建数据库服务，这可能另开连接、遗漏配置并且无法统一关闭。先定位注册、令牌、导出和模块导入。

## 作用域是成本与语义的选择

请求作用域让实例跟随请求，适合确有请求级依赖的场景，但会增加创建成本并影响依赖链。瞬态为不同消费者提供不同实例，也不是简单的“更安全”。把所有服务改成请求级不能解决数据库事务、分布式锁或持久会话一致性，反而可能每请求建昂贵资源。

多数个人API可以单例服务加显式用户参数，状态放专门仓库，职责更可见。日志请求标识可通过异步上下文减少传参，但核心权限仍建议明确携带。选择依据是状态生命周期，而不是某个作用域看起来高级。

## 测试替换为什么有价值

模型和邮件这类外部服务可用确定替身测试业务，不需要每次发公网请求。替换同一令牌，消费者不改代码，能验证失败、超时和边界。数据库持久化则仍用真实临时库补集成，不能全部替换后宣称SQL正确。依赖注入让测试可控，不自动保证测试有效。

替身结构应符合真实契约，尤其异步返回、取消信号和错误形状。一个永远同步返回成功的替身可能掩盖遗漏等待与失败清理。将取消或坏结果作为测试输入，能看到真正责任边界。

## 深入练习与验收

让两个控制器注入同一计数服务，观察单例共享；再有意重复模块注册，比较实例行为并恢复。给配置令牌用符号，故意创建同名新符号观察失败，写出原因。最后将外部模型通过令牌切fake与真实适配，业务服务不变。

验收能解释令牌、创建方式、可见性、作用域和资源关闭五件事。依赖错误不靠复制提供者到所有模块解决，也不以到处手动新建绕过。容器的价值是使对象关系和生命周期可管理，而非让所有代码依赖一个隐形全局。

## 继续学习

[上一课](../01-环境与基础/04-Controller与请求参数.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../01-环境与基础/06-Module与依赖组织.md)

