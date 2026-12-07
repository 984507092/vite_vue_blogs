---
title: FeatureModule 与共享模块：功能边界和实例复用
description: 让两个真实功能模块消费同一个导出时钟，理解功能组织、重复注册与共享范围的实际关系。
track: nest
stage: 09-HTTP框架与模块基础
order: 67
date: 2026-12-04
sources:
  - https://docs.nestjs.com/modules
  - https://docs.nestjs.com/fundamentals/dynamic-modules
---

# FeatureModule 与共享模块：功能边界和实例复用

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 为什么按功能组织

前置是上一课的四种模块配置。目标是把一组相关控制器、服务与内部依赖放进功能模块，并只公开需要的入口。FeatureModule是常见组织名称，不是一个强制继承的特殊基类。笔记、审计、认证等功能各自有边界，根模块负责组装，避免所有注册都挤在一个不断增长的AppModule。

按功能组织不意味着“每个文件都建一个模块”，也不意味着任意公共工具都应成为全局模块。模块是可见性与依赖组织，普通纯函数可以直接代码导入；需要容器管理或共享资源的能力再通过Provider表达。过度拆分会制造复杂导入图，拆分不足则难以隐藏实现，判断依据是职责和变化边界。

## 共享模块公开什么

本包SharedModule注册一个ClockService并导出。笔记功能模块和AuditModule都导入它，分别在控制器读取clock.id。它们消费同一个注册关系，因此在同一应用中取得同一个时钟身份；控制器并没有各自new一个时钟。

```ts
@Injectable()
export class ClockService {
  readonly id = randomUUID()
}
@Module({ providers: [ClockService], exports: [ClockService] })
export class SharedModule {}

@Module({ imports: [SharedModule], controllers: [AuditController] })
class AuditModule {}
```

FeatureModule同样在imports引入SharedModule，但只向外exports NotesService。内部仓库、配置与Guard没有随意公开。这样另一个模块想调用笔记用例时只需要消费服务，不必知道笔记使用什么存储。共享模块表达公共能力，不是把所有实现细节合并为一个全局工具箱。

## 实例复用与注册重复

如果两个功能模块都直接把ClockService写进各自providers，它们可能创建各自的注册与实例。名字相同不代表共享。正确的模块复用需要一致的导出导入关系；测试最好比较对象身份或有意义的构造标识，而不是仅看两个对象返回相同时间，因为两个不同实例也能产生相似结果。

此处共享范围是同一Nest应用容器。多个进程、容器副本或独立createNestApp调用仍拥有不同内存状态。不能把共享ClockService改成共享Map后，就称为全系统缓存或分布式协调。动态模块用不同配置注册时也需要明确是否期望独立实例，不能忽略注册身份和配置差异。

## 完整可运行实验

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build`，执行 `node lessons/lesson-16.mjs`。以下脚本经过两个真实HTTP入口，验证各功能模块的注入关系。

```js
import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('express', async base => {
  const notes = await (await fetch(`${base}/api/notes/clock`)).json()
  const audit = await (await fetch(`${base}/api/audit/clock`)).json()
  assert.equal(notes.id, audit.id)
  console.log('two feature modules consume the same exported shared clock')
})
```

两次响应中的id相同是预期，每次新建应用则产生新的id。测试不要求固定UUID，只比较当前应用内关系。因为请求经过Controller，若模块未注册或路由未建立，脚本也会失败，验证范围比仅从一个容器app.get取值更完整。仍然没有账号、数据库或跨实例共享声明。

## 功能模块的演进方式

FeatureModule.register接收seed配置并返回动态模块描述，属于同一功能的一种组装方式。静态模块适合固定注册，动态模块适合由调用方提供选项；动态不等于运行中每个请求重建模块。配置应该在启动时验证，避免服务已对外监听后才发现关键值缺失。

共享资源要有清楚拥有者。例如数据库连接由基础设施提供者创建和关闭，功能模块仅使用，不在每个控制器结束时关闭。反过来，不要让SharedModule逐步依赖所有功能模块，否则公共层反而形成循环与隐性耦合。出现循环时先重新审视接口方向，避免只用全局标记让依赖看起来可用。

## 练习与验收

画出AppModule、FeatureModule、AuditModule、SharedModule四个节点，标明ClockService与NotesService分别向谁可见。预测在两个功能模块各自重新注册时钟会如何改变id，再在隔离副本验证并恢复。设计一个共享配置模块时，列出允许公开的只读值和不能公开的内部实现。

验收提交两条HTTP响应、相同身份断言、应用关闭结果和共享范围说明。能够解释模块是功能与依赖边界、Provider是实例来源、export决定公开能力，三者如何共同产生复用，而不是用“都是单例所以一定一样”代替推导。参考：[共享与功能模块](https://docs.nestjs.com/modules)。

[上一课](./15-Module配置关系.md) · [下一课](./17-同步异步Provider与读写.md) · [阶段目录](./index.md)
