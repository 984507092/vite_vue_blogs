---
title: "Module 与依赖组织"
description: "使用imports/providers/controllers/exports形成明确边界，理解动态模块与循环依赖。"
track: "NestJS"
stage: "01-环境与基础"
order: 6
date: 2026-12-04
sources:
  - https://docs.nestjs.com/modules.md
---

# Module 与依赖组织

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 目标与前置

已理解provider。本课把功能按模块组织，让控制器只使用模块公开的能力。@Module中的controllers注册入口，providers注册内部依赖，exports声明提供给其他模块的token，imports引入对方公开能力。

import TypeScript文件和@Module.imports是不同层：前者使标识符可引用，后者告诉DI容器建立模块依赖。只写import语句不会让另一个模块的provider自动可注入。

## 可运行的两个模块

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Injectable()
class CatalogService {
  list() { return ['模块','依赖注入']; }
}
@Module({providers:[CatalogService],exports:[CatalogService]})
class CatalogModule {}

@Controller('catalog')
class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get()
  list() { return this.catalog.list(); }
}
@Module({imports:[CatalogModule],controllers:[CatalogController]})
class AppModule {}

const app=await NestFactory.create(AppModule);
await app.listen(3200,'127.0.0.1');
```

运行 `npm run build`、`npm start`，GET http://127.0.0.1:3200/catalog 应返回两个主题。移除CatalogModule.exports里的CatalogService，依赖解析应失败；恢复后可运行。这说明exports是DI公开边界。

## 项目怎样使用模块

完整知识库示例使用AppModule.register(config)动态模块组装ConfigModule、JwtModule、DatabaseService、AuthService与ArticlesService。register返回DynamicModule对象，配置在应用创建时确定；测试可以给随机数据库路径，而不修改生产.env。

为了便于从0阅读，示例把少量功能放在根动态模块，并没有为了目录数量强拆所有feature。实际功能增多后可引入AuthModule、ArticlesModule、DatabaseModule，公开所需token。不要在多个模块各自providers:[DatabaseService]，否则可能创建多份连接而非共享实例。

## 循环依赖与验收

A依赖B、B又依赖A时，先检查职责是否缠绕。forwardRef是工具，不是优先设计；可把共同能力提到第三个模块，或让上层服务负责协调。全局模块也不应用来掩盖所有imports缺失。

练习把控制器和服务拆成独立.ts文件，相对导入写.js扩展名，build后输出不变。验收能指出提供者所属模块、谁导入谁、公开了哪个token。若“无法解析依赖”，先检查注册、exports、imports、token和运行时类型，而不是随便复制provider到所有模块。

## 模块边界是能力公开而不只是文件夹

一个功能模块可以拥有控制器、服务和内部仓库，只导出其他功能真正需要的能力。目录位置让人找文件，模块元数据让容器建立可见关系，两者不能互相替代。源码导入一个类只是获得标识符，不代表该类的实例已进入当前容器作用域。

导出太多会使其他模块依赖内部细节，之后修改表结构或服务拆分就到处受影响；导出太少则需要明确公共用例，而不是反复复制内部提供者。先问调用方需要“读取一条受权文章”还是“拿到整个数据库连接”，通常前者边界更好。

模块不必和每张表一一对应。一个用例可能跨几种存储，业务概念也可能不同于数据库实体。学习项目规模小，用根动态模块组织足够；增长后按认证、文章、任务等功能拆分，保持公开契约，而不是为了目录数量先造许多只转发一行的层。

## 依赖方向怎样影响维护

上层用例依赖抽象能力，基础设施实现能力，入口负责组合。若文章服务调用认证服务、认证又调用文章再反过来依赖，模块图出现环，应检查共同职责能否独立或由协调层组织。延迟引用工具可以处理某些技术环，却不应成为设计默认。

共享令牌、类型和纯规则适合无副作用文件，减少导入初始化环。不要为了方便把启动入口也导出到一个大索引文件，业务导入一个类型就可能顺便加载整个应用。模块聚合文件应审慎，尤其装饰器与运行时类身份会受初始化时机影响。

## 动态配置和多实例语义

动态模块返回由参数决定的描述，可注册不同客户端或测试资源。参数不同可能代表不同实例，调用方应知道是全应用唯一数据库还是多个命名连接。方法叫根注册并不自动保证唯一，注册位置与令牌设计才决定行为。

全局模块减少重复导入，却也隐藏依赖。配置等基础能力可明确全局，业务服务不应全部全局化。否则测试很难知道一个控制器到底需要什么，移到别的应用时突然缺隐含资源。显式导入让依赖图可读，故障更容易定位。

资源创建与关闭仍由拥有模块负责。另一个模块使用导出的仓库，不应在请求结束关闭共享连接；测试关闭整个应用后再删临时目录。多模块重复注册数据库尤其容易使迁移和锁语义分裂，必须有真实集成验证。

## 迁移项目结构的安全方法

先保留外部HTTP测试，再移动一组职责、修改导入导出，运行相关验证。不要一次重命名所有目录同时改变业务规则，否则失败难以归因。公开接口保持时，纯结构重构不应改变响应、权限和持久结果；若有改变则明确作为需求处理。

模块测试可只构建目标功能及必要依赖，验证容器能解析；全应用测试补真实路径与跨模块协作。只测一个服务手动新建成功，不证明模块元数据正确；只启动全应用，又可能因全局资源掩盖某模块本身缺声明。两类证据互补。

## 练习与验收

把最小目录拆成控制器、服务、模块和令牌文件，标注导入箭头；移除一次导出和一次模块导入，记录不同错误。再设计一个只公开只读查询能力的模块，让工具系统无法取得写方法。

通过标准是能指出每个提供者属于谁、谁能看见、谁创建关闭、为什么需要这个公开能力。模块化的目标是让变化有边界，不是把一个大文件机械切成很多相互纠缠的小文件。

## 继续学习

[上一课](../01-环境与基础/05-Provider与依赖注入.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../09-HTTP框架与模块基础/01-Express是什么.md)

