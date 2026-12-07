---
title: Singleton scope：共享实例与状态边界
description: 用真实容器计数理解默认单例、模块注册与跨请求共享，避免把实例复用误认为业务并发安全。
track: nest
stage: 08-请求与生命周期
order: 48
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/injection-scopes
  - https://docs.nestjs.com/providers
---

# Singleton scope：共享实例与状态边界

<MechanismDiagram id="nest-injection-scope" title="Nest scope：实例按应用、请求还是消费者复用" />

**读图：** 同一注册关系下，上行 DEFAULT 的实例供多个消费者复用；中行 REQUEST 按请求上下文分开，同请求的消费者可复用同一个实例；下行 TRANSIENT 为不同消费者提供专属实例。横向箭头表示注入持有，不是每调用一次方法就创建一次。请求作用域依赖可能使依赖它的消费者也按请求解析，而注入瞬态服务不会自动把单例消费者变成请求作用域。

## 学习目标与前置

前置是 Provider、token、模块导入导出以及 await。学完要能预测默认提供者在连续请求中的实例数量，辨别“由一个容器共享”和“整个系统永远只有一个”之间的差别，避免将当前用户等请求状态放进共享字段。本课的 singleton 指 Nest 默认注入作用域，不是要求你手写一个全局变量实现设计模式。

## 实例究竟在哪个范围共享

默认 Scope.DEFAULT 的提供者通常随应用容器创建，在同一注册关系中被消费者共享。共享的是对象身份，不是每次方法调用的返回值。两次请求调用相同服务的方法，服务对象可以相同，方法参数与局部变量仍是各次调用自己的数据。容器还负责解析构造依赖，手工 new 一个同名类并不等于取到了容器实例。

这里的边界是应用上下文和提供者注册。多个进程、多个容器副本各有自己的实例；两个独立 Nest 应用也不能因为处于同一个 Node 进程就假设共享对象。把同一类重复注册到不同模块可能产生额外实例。通常通过模块导出和导入复用既有提供者，而不是依赖报错后在每个模块都补一个 providers 项。

这也是“单例锁”容易失效的原因。共享字段中的 busy 能协调当前对象的调用，不会阻止另一个进程处理相同业务。真实库存、账户和跨副本任务需要权威存储与明确并发协议。实例作用域决定内存对象的复用方式，不会自动扩大数据库事务、幂等或分布式锁的边界。

## 默认单例为何仍可能串请求

JavaScript 回调通常顺序执行，但 await 会交还控制权。若服务先把 alice 写进 currentUser 字段，等待网络时另一个请求写入 bob，前一请求恢复后就可能读到 bob。这不是引擎开了多个 JavaScript 线程才会发生的竞态。稳定的做法是把用户作为显式参数传给方法，让请求状态留在局部变量或有明确上下文的对象里。

数据库连接池、无请求状态的计算服务和有容量限制的公共缓存通常适合复用。当前响应、临时事务、当前登录用户和一次生成的 AbortController 不适合随意保存在单例字段。若确实需要共享 Map，必须说明键的权限范围、容量、过期、并发修改和关闭时清理方式，不能仅靠“单例节省开销”决定所有状态归属。

## 真实提供者与计数

下载 [Nest 项目](/learning/nest-knowledge-api.zip)，在项目根目录 npm ci 后进入 labs/lifecycle。完整 app.ts 注册下面的提供者以及 SingletonController。计数服务也由 Nest 创建，用来记录构造次数。

```ts
@Injectable({ scope: Scope.DEFAULT })
export class SingletonProbe {
  readonly id: number
  constructor(counter: InstanceCounter) {
    this.id = counter.next('singleton')
  }
}
```

省略 scope 时同样使用默认作用域。这个编号是该实验中某种实例的构造序号，不是随机 ID，也不是多进程全局序列。控制器的构造函数另外递增 singletonController，以便同时观察控制器是否被重建。

```sh
npm run build
node scenario.mjs singleton
npm test
```

下面是可保存在实验目录 observe-singleton.mjs 的完整观察代码。它读取真实 HTTP 响应，不通过手工创建对象模拟 DI。

```js
import assert from 'node:assert/strict'
import { createLab } from './dist/app.js'
const app = await createLab()
try {
  await app.listen(0, '127.0.0.1')
  const base = await app.getUrl()
  const first = await (await fetch(`${base}/singleton`)).json()
  const second = await (await fetch(`${base}/singleton`)).json()
  assert.equal(first.id, second.id)
  assert.equal(first.controller, second.controller)
  assert.equal(second.counts.singleton, 1)
  assert.equal(second.counts.singletonController, 1)
  console.log({ first, second })
} finally {
  await app.close()
}
```

全新应用中服务与此控制器的计数都为一，连续请求不会再增长。与下一课的请求控制器比较，才能说明差别来自容器上下文，而不是 HTTP 请求碰巧被合并。实验依赖锁定 Nest 12.6.3，strict 编译先于五项测试执行。

## 设计与排错

看到构造日志多次出现时，先检查是否启动了多个应用、是否观察模式重复执行，以及模块是否重复注册。看到用户串线时，检查共享字段和异步边界，不要直接把所有服务改为请求作用域。后者可能增加实例创建，还可能把数据库连接也按请求创建，形成新的资源问题。

单例对象在应用关闭前可能长期存活，但正常关闭钩子不是崩溃时的最终保障。内存内容在强制终止后会丢失；业务需要恢复时必须持久化。把更多东西放进单例只增加保留时间，不会得到持久性，也可能让缓存和订阅成为内存泄漏来源。

练习先画出 Controller、SingletonProbe 和 InstanceCounter 的引用关系，再预测十次请求后的数量。另在两个独立应用上下文分别运行观察代码，说明为什么不能用某一个应用的计数代表全系统。验收应给出实例范围、状态归属、两次请求输出和关闭行为，并能解释“对象共享”与“业务并发正确”是两项需要分别验证的性质。

依据：[Nest 注入作用域](https://docs.nestjs.com/fundamentals/injection-scopes)。

[上一课](./01-Middleware请求链.md) · [下一课](./03-Request作用域.md) · [阶段目录](./index.md) · [Nest 路线](../index.md)
