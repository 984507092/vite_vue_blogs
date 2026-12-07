---
title: Module 配置关系：imports、controllers、providers、exports
description: 用缺失导出的真实启动失败理解模块可达性和依赖可见性，避免把四个配置数组当作同一个注册入口。
track: nest
stage: 09-HTTP框架与模块基础
order: 66
date: 2026-12-04
sources:
  - https://docs.nestjs.com/modules
  - https://docs.nestjs.com/fundamentals/custom-providers
---

# Module 配置关系：imports、controllers、providers、exports

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 四个名字回答四个问题

前置是Controller、Service和Provider。目标是准确解释模块描述中四个数组的职责，并通过一个会失败的真实容器证明“导入模块不等于获得里面所有私有依赖”。Module是Nest组织功能与依赖可见性的单位，不是磁盘文件夹；把两个文件放在同一目录不会自动建立注入关系。

controllers声明当前模块要注册的控制器，providers声明当前模块提供哪些依赖，imports声明当前模块依赖哪些其他模块的公开能力，exports则决定本模块对消费者公开哪些提供者或模块。它们不能任意交换。把服务放进controllers不会得到相同语义，把类文件import进JavaScript也不等于在Nest模块中完成注册。

## 代码导入与容器导入是两种关系

ESM import使代码能够引用某个类或token，Nest imports决定容器的模块依赖图。编译器能找到一个类，不代表当前模块能注入该类对应提供者。要消费另一个模块的服务，通常需要对方在exports公开它，当前模块在imports引入对方；服务自己的构造依赖仍由其所属模块解析，不要求消费者把内部仓库都重新注册。

这个边界让模块能隐藏实现。例如笔记模块对外只公开NotesService，内部REPOSITORY、OPTIONS和Guard仍可保持私有。若以后仓库换成数据库，消费者只依赖公开服务，不必知道连接细节。exports不是TypeScript的export关键字，后者公开代码符号，前者公开容器能力，二者需要分别检查。

## 一个故意缺失导出的实验

完整包内inspectMissingExport创建以下隔离模块。HiddenModule注册HiddenClock却不导出，BrokenModule导入前者，并让MissingExportConsumer请求这个私有依赖。因此启动应失败，而不是静默越过可见性规则。

```ts
@Injectable()
class HiddenClock {}
@Module({ providers: [HiddenClock] })
class HiddenModule {}
@Injectable()
class MissingExportConsumer {
  constructor(readonly clock: HiddenClock) {}
}
@Module({ imports: [HiddenModule], providers: [MissingExportConsumer] })
class BrokenModule {}
const context = await NestFactory.createApplicationContext(BrokenModule, {
  logger: false, abortOnError: false,
})
await context.close()
```

这是实际Nest容器，不是自己写一条if模拟模块错误。abortOnError:false允许测试捕获启动拒绝，正常场景并不保留一个已失败应用继续服务。不要直接把错误改成可选依赖后返回空数据，除非业务确实定义了依赖可缺省的含义。

## 完整运行与正确结果

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build` 后执行 `node lessons/lesson-15.mjs`。它期望容器失败，所以脚本正常退出代表错误被准确验证。

```js
import assert from 'node:assert/strict'
import { inspectMissingExport } from '../dist/src/nest-app.js'
await assert.rejects(inspectMissingExport(), /MissingExportConsumer|HiddenClock/)
console.log('importing a module does not expose its private providers')
```

预期启动错误明确包含消费者或依赖名称。修复方案是在HiddenModule的exports中公开HiddenClock，或重新设计让当前模块消费一个公开接口；不是把整个框架改成全局，也不是在BrokenModule复制同一个类的注册。重复注册可能创建另一个实例，看似错误消失，实际改变对象生命周期和状态共享。

## 模块图不是依赖的全局搜寻

Nest不能因为某个深层模块恰好注册了同名服务，就让任何其他模块随意获取。清晰的公开接口有助于单元测试和重构，也防止功能模块依赖彼此内部实现。模块之间若相互引用，应先检查职责是否混杂、共享契约是否应独立，不能遇到循环就机械使用forwardRef包装全部依赖。

根模块负责组装功能，未导入的功能模块不在应用图中，控制器也就没有可达路由。HTTP404可能是路由路径错，也可能模块根本未被组装；DI启动失败则多关注注册与可见性。区分阶段能减少盲目修改控制器装饰器。一个健康路由成功也不能证明每个功能模块都已加载。

## 练习与交接验收

画一个根模块、笔记模块和共享时钟模块的图，给每条边标明代码引用或容器导入。列出哪些提供者属于内部实现、哪些允许外部消费，再为一种缺失画出最小修复。不要在正式实验中留下BrokenModule作为应用入口，失败场景只由观察函数隔离创建。

验收需要说清四个数组的不同职责、ESM与Nest导入的差别，以及为什么复制Provider注册不是首选修复。提交一次预期失败输出和正常应用仍可运行的结果，不能用“编译通过”代替容器启动证据。参考：[Nest Modules](https://docs.nestjs.com/modules)。

[上一课](./14-Service与Provider.md) · [下一课](./16-FeatureModule与共享模块.md) · [阶段目录](./index.md)
