---
title: Request scope：请求上下文与依赖传播
description: 用两个消费者和两次真实请求观察请求级共享、跨请求隔离，以及作用域沿依赖链传播的成本。
track: nest
stage: 08-请求与生命周期
order: 49
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/injection-scopes
  - https://docs.nestjs.com/fundamentals/module-ref
---

# Request scope：请求上下文与依赖传播

<MechanismDiagram id="nest-injection-scope" title="Nest scope：实例按应用、请求还是消费者复用" />

**读图：** 同一注册关系下，上行 DEFAULT 的实例供多个消费者复用；中行 REQUEST 按请求上下文分开，同请求的消费者可复用同一个实例；下行 TRANSIENT 为不同消费者提供专属实例。横向箭头表示注入持有，不是每调用一次方法就创建一次。请求作用域依赖可能使依赖它的消费者也按请求解析，而注入瞬态服务不会自动把单例消费者变成请求作用域。

## 目标与前置

前置是上一课的默认单例、模块注册和 HTTP。目标是理解请求作用域中的“请求”指容器上下文，观察同一请求里的共享与不同请求之间的隔离，解释为什么只给一个底层服务加 Scope.REQUEST 也可能让上层控制器重建。它是一项对象生命周期策略，不是所有并发问题的通用修复。

## 同请求共享，跨请求分离

在标准 HTTP 请求处理中，Nest 为请求建立相应上下文，请求作用域提供者按需在这个上下文中解析。同一上下文和同一注册关系内，两个消费者依赖 RequestProbe，通常得到同一个对象；下一次请求有另一个上下文，因此得到新对象。不要把“请求作用域”理解成每调用一次服务方法就创建一个对象，那是不同维度。

如果某个默认消费者依赖请求级对象，消费者也不能继续以一个全局固定实例服务所有请求，否则它只能持有某个旧请求的依赖。Nest 会沿依赖方向传播请求作用域。实验中 ConsumerLeft 和 ConsumerRight 都依赖 RequestProbe，ScopeController 又依赖两个消费者，所以每次请求都会构造这一整条相关分支。

传播不是把整棵依赖图都重建。RequestProbe 依赖的 InstanceCounter 仍是单例，SingletonProbe 也继续跨请求复用。准确画箭头很重要：是谁需要一个随请求变化的依赖，谁就受到影响；一个被多个请求对象调用的无状态单例，不会因此自动变成请求实例。仅凭“系统用了 request scope”无法预测数量，必须观察实际依赖图。

## 何时使用，何时保留显式参数

真正需要请求级缓存、跟踪上下文或某些按请求组织的数据时，可以选择此作用域。若方法只需要一个已经验证的 ownerId，把它作为参数传递通常更直接，测试也更容易。不要为了少传一个字符串就让大量服务随请求重建，更不要把新建数据库连接当作请求隔离的必要条件。

请求级对象并不天然可信。若把未经认证的 tenantId 从头部放进去，隔离的是错误数据的存放位置，授权漏洞仍然存在。异步后台工作、定时任务和消息消费者也不天然拥有 HTTP request；不能直接复制 HTTP 范式后期待所有入口自动建立同样上下文。各入口需要明确身份与工作边界。

## 完整实验与实例数量

下载 [Nest 项目](/learning/nest-knowledge-api.zip)，根目录 npm ci 后进入 labs/lifecycle。完整 app.ts 通过真实 Nest 容器创建以下服务，并将它同时注入左右两个消费者。

```ts
@Injectable({ scope: Scope.REQUEST })
export class RequestProbe {
  readonly id: number
  constructor(counter: InstanceCounter) {
    this.id = counter.next('request')
  }
}
```

```sh
npm run build
node scenario.mjs request
npm test
```

也可以将下面完整观察程序保存在本实验目录，编译后用 Node 执行。它连续发出两次实际请求，并核对容器构造计数。

```js
import assert from 'node:assert/strict'
import { createLab } from './dist/app.js'
const app = await createLab()
try {
  await app.listen(0, '127.0.0.1')
  const base = await app.getUrl()
  const first = await (await fetch(`${base}/scopes`)).json()
  const second = await (await fetch(`${base}/scopes`)).json()
  assert.equal(first.request.left, first.request.right)
  assert.equal(second.request.left, second.request.right)
  assert.notEqual(first.request.left, second.request.left)
  assert.equal(first.singleton.left, second.singleton.right)
  assert.equal(second.counts.request, 2)
  assert.equal(second.counts.consumerLeft, 2)
  assert.equal(second.counts.consumerRight, 2)
  assert.equal(second.counts.requestController, 2)
  console.log({ first, second })
} finally {
  await app.close()
}
```

预期第一次请求左右 request 编号同为一，第二次同为二；单例始终为一。两个消费者和请求控制器各构造两次。编号属于各类型自己的计数，不能把跨类型相同数字解释成同一个对象。Transient 在该图里的数量留到下一课单独解释。

## 生命周期与资源边界

请求处理完成后，对象只有在不再被引用时才有机会回收，不应依赖“响应一结束马上触发某个对象析构”来释放业务资源。把请求实例塞进长期单例 Map，仍然会延长其存活，甚至保留请求正文与连接。可关闭资源应有明确拥有者和 finally 等清理路径，垃圾回收不是事务提交或外部锁释放协议。

从容器手动解析请求级对象时，也要明确上下文。不能用 app.get 随意取得一个“全局请求实例”，也不能每解析一次就生成新的上下文后指望共享仍成立。需要 ModuleRef.resolve 等能力时，先理解 ContextId 和实际入口的关系，再设计测试；不要把高级容器 API 当成绕过生命周期错误的快捷方式。

## 练习与验收

先不运行，画出两个消费者、请求服务、单例和控制器的图，预测三次请求的数量，再验证。检查是否有请求对象被保存到单例字段，说明将用户改成显式参数后哪些实例可以恢复默认作用域。最后为一个后台任务写出独立上下文设计，明确它没有浏览器请求生命周期。验收必须同时说明共享范围、传播方向、额外创建成本与资源释放，不能只背“每请求一个”。

参考：[注入作用域](https://docs.nestjs.com/fundamentals/injection-scopes)、[ModuleRef](https://docs.nestjs.com/fundamentals/module-ref)。

[上一课](./02-Singleton作用域.md) · [下一课](./04-Transient作用域.md) · [阶段目录](./index.md) · [Nest 路线](../index.md)
