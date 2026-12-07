---
title: "Module 模块边界"
description: "通过 imports、providers、controllers 与 exports 定义 Nest 依赖可见性。"
track: fullstack
stage: "04-后端服务开发"
order: 2
date: 2026-12-07
sources:
  - https://docs.nestjs.com/modules
  - https://docs.nestjs.com/fundamentals/dynamic-modules
---

# Module 模块边界

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

Nest Module 是容器中的依赖边界。它不只是把文件分进目录，而是声明哪些类由本模块创建、需要从哪些模块获取能力、哪些能力允许外部注入。前置是已经能够启动 Nest 应用。本文用只读目录服务说明边界，随后再把同一机制用于数据库模块。

## 四个数组各管什么

`controllers` 注册处理 HTTP 的类；`providers` 注册可被容器创建的依赖；`imports` 引入别的模块公开的能力；`exports` 公开本模块允许其他模块使用的 Provider。TypeScript 的 `export` 只影响语言层导入，Nest 的 `exports` 影响容器可见性，两者不能互相代替。

在已安装本分支依赖的实验副本中，将 `src/main.ts` 替换为以下完整程序。构建后执行 `node dist/main.js`，访问 `http://127.0.0.1:3201/api/catalog`。

~~~typescript
import 'reflect-metadata';
import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Injectable()
class CatalogService {
  list() { return ['tasks', 'health']; }
}
@Module({ providers: [CatalogService], exports: [CatalogService] })
class CatalogModule {}

@Controller('catalog')
class CatalogController {
  constructor(private readonly catalog: CatalogService) {}
  @Get()
  list() { return { resources: this.catalog.list() }; }
}
@Module({ imports: [CatalogModule], controllers: [CatalogController] })
class AppModule {}

async function main() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  await app.listen(3201, '127.0.0.1');
}
void main();
~~~

预期得到 `{"resources":["tasks","health"]}`。现在移除 `CatalogModule` 中的 `exports`，重新构建启动，应该在应用初始化时报告无法解析 `CatalogController` 的依赖。此时不是路由问题，也不是数据库掉线；控制器所在模块没有权限访问该 Provider。恢复导出后才能继续。

## 实例如何跨模块共享

导入一个正确导出的模块，可以复用它管理的默认作用域实例。不要为了修复依赖错误，把同一个 Service 机械地重新加入每个模块的 `providers`：这样可能产生不同实例，导致不同缓存、配置或数据库连接。先画出消费者模块、依赖所在模块、导出链，再修改注册位置。

完整任务项目中的 `RuntimeModule.register(config)` 是动态模块：调用返回一个模块定义对象，把运行参数注册为 `useValue`，再公开仓储和身份 Guard。它仍遵守普通模块的可见性规则。Guard 通过类元数据在消费模块中创建时，其配置 token 也必须可见，因此示例明确导出 `LAB_CONFIG`。

动态模块适合连接地址、租户配置等启动参数，不意味着每个请求都调用一次 `register`。应用组合时配置一次，再通过明确的导入链分享实例。`@Global` 能减少导入声明，但也会隐藏模块的真实依赖；小项目优先使用显式边界，避免把全部基础设施都变成全局状态。

## 边界与业务拆分

模块可按任务、认证、导出等业务能力组织，未必按每张表建立一个模块。两个模块互相导入通常意味着职责或依赖方向需要重看；`forwardRef` 只能延后解析，不能消除业务耦合。更合理的方案可能是提取共同契约，或让上层工作流协调两个独立模块。

模块导入也不会自动给路由增加路径前缀。目录叫任务模块、模块类叫 TasksModule，都不决定客户端地址；地址仍由控制器和入口配置组合。把依赖关系与 URL 设计分开，才能在调整工程结构时保持已发布接口稳定。

验收时，在实验中制造并修复缺失导出的错误，解释为何给消费者复制一个 Provider 不是等价修复。然后打开完整项目 `tasks.module.ts`，指出静态类、动态模块返回值和配置实例分别在哪一层。完成后恢复副本，进入请求映射课程。

## 官方参考

[模块](https://docs.nestjs.com/modules) 说明可见性和导出；[动态模块](https://docs.nestjs.com/fundamentals/dynamic-modules) 说明配置如何参与应用组合。

[课程目录](./index.md) · [下一课：Controller 请求映射](./03-Controller请求映射.md)
