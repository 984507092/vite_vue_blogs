---
title: 同步与异步 Provider：初始化完成后服务读写
description: 通过useValue与异步useFactory组装真实仓库，验证启动等待、token注入、写后读取与快照隔离。
track: nest
stage: 09-HTTP框架与模块基础
order: 68
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/custom-providers
  - https://docs.nestjs.com/fundamentals/async-providers
---

# 同步与异步 Provider：初始化完成后服务读写

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 先分清初始化与业务方法

前置是Provider token与模块可见性。目标是让同步配置、异步资源准备和服务读写形成明确顺序。异步Provider指提供者创建过程返回Promise，Nest等待它解析后再把完成的依赖交给消费者；不表示该服务每个方法都自动变成异步，也不表示请求到来时才随便重新连接一次资源。

同步useValue适合已经构造好的只读选项或受控替身；useClass指示容器创建类；useFactory通过明确依赖计算或建立一个值；useExisting复用既有注册而不是再创建一份。选择方式应对应资源拥有关系。不要为了让编译通过把每个依赖都改成任意useValue，这会绕开本来需要的初始化与清理。

## 真实异步工厂

本包OPTIONS使用同步值，REPOSITORY使用依赖OPTIONS的异步工厂。delay只用来使初始化确实跨过异步边界，不模拟数据库可靠性。创建完成返回MemoryNotesRepository，NotesService通过同一Symbol token注入。

```ts
providers: [
  { provide: OPTIONS, useValue: { seed } },
  {
    provide: REPOSITORY,
    inject: [OPTIONS],
    useFactory: async (options: { seed: string }): Promise<NotesRepository> => {
      await delay(2)
      return new MemoryNotesRepository(options.seed)
    },
  },
  NotesService,
]
```

Nest在完成依赖解析之前不会让NotesService拿一个尚未准备好的仓库。真实数据库场景应在失败时拒绝启动或采用明确降级，不应捕获连接失败后返回一个看似正常的空对象。设置启动预算并记录失败阶段也重要，否则一个永不完成的工厂会让应用一直卡在启动中。

## 读写语义不由DI自动决定

MemoryNotesRepository的构造函数创建seed编号一，add生成新记录，list返回复制后的条目。复制避免调用方改写读取结果就污染内部记录，但它只处理当前浅对象结构；若字段将来含嵌套引用，需要重新定义隔离契约。不要把“返回了新数组”误当成所有深层对象已经不可变。

```ts
export class MemoryNotesRepository implements NotesRepository {
  readonly ready = true
  private readonly notes: Note[]
  constructor(seed: string) { this.notes = [{ id: 1, title: seed }] }
  list() { return this.notes.map(note => ({ ...note })) }
  add(title: string) {
    const note = { id: this.notes.length + 1, title }
    this.notes.push(note)
    return { ...note }
  }
}
```

写入发生在单进程内存，不需要等待磁盘提交，因此add是同步方法。如果换数据库，应将接口与调用方一起改为清楚的异步完成语义，await真实提交后再响应；不能只在某层随意加async而让上层忽略返回Promise。事务、并发冲突与恢复是仓库协议，容器不会替你自动生成。

## 完整运行与读回

下载 [实验包](/learning/http-frameworks-lab.zip)，根目录 `npm ci`、`npm run build` 后执行 `node lessons/lesson-17.mjs`。完整脚本如下，在真实Fastify适配器Nest应用初始化后解析服务。

```js
import assert from 'node:assert/strict'
import { NotesService } from '../dist/src/nest-app.js'
import { withNest } from './support.mjs'
await withNest('fastify', async (_base, app) => {
  const service = app.get(NotesService)
  assert.equal(service.list().ready, true)
  assert.deepEqual(service.read(1), { id: 1, title: 'seed' })
  const added = service.add('write')
  const snapshot = service.list()
  snapshot.items[0].title = 'mutated outside'
  assert.deepEqual(service.read(added.id), added)
  assert.equal(service.read(1).title, 'seed')
  console.log('async factory resolved before reads and writes; snapshots are copied')
})
```

预期仓库ready、seed存在、新写入可读，外部修改快照不改变内部seed。这些断言既不是数据库持久性，也不是并发负载证明。完整HTTP测试另验证POST与GET调用同一服务，二者互补；直接服务调用更聚焦业务，网络测试更覆盖入口。

## 故障与资源关闭

初始化超时必须由应用定义，不能把两毫秒教学等待当成真实资源预算。若连接已部分建立后工厂失败，也要关闭已经拥有的句柄；仅让Promise拒绝并不保证外部资源自动释放。资源清理和依赖解析是相邻但不同的责任。

工厂使用的token与inject数组顺序要对应参数，接口类型不会在运行时自动定位某个实现。初始化失败先看当前依赖，避免把依赖解析错误与数据库操作错误混为一谈。若工厂创建连接，应明确由哪个提供者关闭，不能在每个请求finally里关闭全局共享连接。

练习让隔离工厂故意拒绝Promise，验证应用在监听之前失败；恢复后再检查ready。然后设计数据库版接口的list/add返回类型与提交语义，不需要本轮真的加入数据库。验收解释同步值与异步工厂如何组装、Nest等待的是什么、服务读写何时完成，以及当前内存状态在重启后为何消失。参考：[异步提供者](https://docs.nestjs.com/fundamentals/async-providers)。

[上一课](./16-FeatureModule与共享模块.md) · [下一课](./18-装饰器工厂与元数据.md) · [阶段目录](./index.md)
