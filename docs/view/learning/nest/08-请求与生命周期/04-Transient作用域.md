---
title: Transient scope：按消费者创建实例
description: 区分按消费者、按请求和按方法调用，用真实 DI 证明瞬态实例的共享与创建数量。
track: nest
stage: 08-请求与生命周期
order: 50
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/injection-scopes
  - https://docs.nestjs.com/fundamentals/custom-providers
---

# Transient scope：按消费者创建实例

<MechanismDiagram id="nest-injection-scope" title="Nest scope：实例按应用、请求还是消费者复用" />

**读图：** 同一注册关系下，上行 DEFAULT 的实例供多个消费者复用；中行 REQUEST 按请求上下文分开，同请求的消费者可复用同一个实例；下行 TRANSIENT 为不同消费者提供专属实例。横向箭头表示注入持有，不是每调用一次方法就创建一次。请求作用域依赖可能使依赖它的消费者也按请求解析，而注入瞬态服务不会自动把单例消费者变成请求作用域。

## 目标与前置

前置是 [Singleton](./02-Singleton作用域.md) 与 [Request](./03-Request作用域.md)。目标是把第三种作用域解释为消费者拥有自己的实例，而不是“调用一次方法就 new 一次”。三个作用域都可能创建多个对象，但决定复用的依据不同，只观察一条构造日志很容易误判。

Transient 提供者不在不同消费者之间共享。某个消费者通过构造注入取得实例后，保存的是一个普通对象引用；以后调用该引用的方法，并不会因为提供者标记为瞬态就再次进行依赖解析。这里的消费者是容器解析图里的对象，不能直接把它等同于 HTTP 请求、某个用户或一次函数调用。

## 为什么它和请求作用域不同

如果默认单例消费者依赖一个 Transient 服务，消费者本身通常仍是单例，它持有的那份服务也会随它保留。另一个消费者会获得自己的实例，但同一消费者跨多次请求仍可能使用原实例。因此瞬态不是自动的请求数据隔离，不能把 currentUser 放进去就声称解决串请求。

Request 则有沿依赖链传播的性质：消费者需要随请求变化的依赖时，消费者也随上下文变化。Transient 不会仅因为被注入，就把整个消费者自动升级为请求级。本实验为了在同一图里对照三种行为，让左右消费者同时依赖 RequestProbe；所以它们每次请求重建。随后各自获得一份 TransientProbe，这是“四个瞬态”的具体前提，不是所有 Nest 程序的固定数量。

## 可用场景与代价

带有消费者专属标签的日志包装、需要局部配置的轻量适配器等，可以考虑瞬态。它表达对象拥有关系，不是提高性能的开关。若对象建立昂贵连接、启动定时器或申请大量内存，消费者数量增多会放大成本；大量请求消费者又会继续扩大构造频率。先设计资源共享与释放，再选择实例作用域。

不要为了获得新对象而到处临时注入或重复注册提供者。若业务本来需要一个一次性的构建结果，普通工厂方法返回明确的新值可能更易理解。若核心需求是事务、外部锁或持久任务状态，三种 DI 作用域都不能代替对应协议。把所有服务标成瞬态只会改变对象数量，不会自动形成正确的业务边界。

## 完整实验中的提供者

下载 [Nest 项目](/learning/nest-knowledge-api.zip)，根目录 npm ci 后进入 labs/lifecycle。app.ts 中真正注册了下面的提供者，左右消费者分别通过构造函数注入它，未手工 new。

```ts
@Injectable({ scope: Scope.TRANSIENT })
export class TransientProbe {
  readonly id: number
  constructor(counter: InstanceCounter) {
    this.id = counter.next('transient')
  }
}
```

左消费者的 transientId 方法只是返回已注入实例的编号。处理器在同一请求里调用它两次，同时返回右消费者的编号，因此一次响应就能比较“同消费者重复调用”与“不同消费者”的差别。

```sh
npm run build
node scenario.mjs transient
npm test
```

下面完整观察脚本可保存到实验目录 observe-transient.mjs，编译后直接执行。它依赖同包的实际 app.ts 产物，真实创建 Nest 容器和两个 HTTP 请求。

```js
import assert from 'node:assert/strict'
import { createLab } from './dist/app.js'
const app = await createLab()
try {
  await app.listen(0, '127.0.0.1')
  const base = await app.getUrl()
  const first = await (await fetch(`${base}/scopes`)).json()
  const second = await (await fetch(`${base}/scopes`)).json()
  assert.notEqual(first.transient.left, first.transient.right)
  assert.equal(first.transient.left, first.transient.repeatedLeft)
  assert.notEqual(first.transient.left, second.transient.left)
  assert.equal(second.counts.singleton, 1)
  assert.equal(second.counts.request, 2)
  assert.equal(second.counts.transient, 4)
  console.log({ first, second })
} finally {
  await app.close()
}
```

## 输入、输出与数量解释

输入是同一路由的两次独立 GET。每次请求左右 RequestProbe 编号相同，左右 TransientProbe 不同，单例始终相同。第二次请求后关键构造数量是单例一、请求级二、瞬态四，左右消费者各二，请求控制器二。同一左消费者的两次方法调用返回相同瞬态编号，直接否定“瞬态按方法调用创建”的误解。

不应依赖具体哪一侧先得到编号，因为构造解析顺序不是业务契约。测试只比较身份关系和数量，不把 left 必须为某个固定数字当成规则。改变依赖图后应重新推导预期，不能保留旧断言再说框架不稳定。计数属于全新隔离应用，手动长时间运行的服务计数会累计，先确认观察的是哪个进程。

## 常见故障与练习验收

如果两个消费者意外共享了业务状态，检查提供者注册和消费者的实际作用域，确认没有通过 useValue 绑定同一个手工对象，也没有把数据放进静态字段。类字段、静态字段和外部模块变量有不同范围；换了实例并不会自动清空共享静态状态。再检查状态是否其实保存在数据库或缓存里，而不是 DI 对象内。

练习画出一个单例消费者注入瞬态服务的图，预测十次请求的实例数量；再与本实验包含 RequestProbe 的图比较，解释差别来自哪里。设计一个消费者专属日志包装，列出允许保存的固定标签和禁止保存的请求秘密。验收提交真实计数、重复调用结果、消费者关系和资源成本，能够用一句明确规则区分三种作用域，而不是只背三个英文名。

依据：[Nest 作用域与消费者关系](https://docs.nestjs.com/fundamentals/injection-scopes)。

[上一课](./03-Request作用域.md) · [下一课](./05-自定义参数装饰器.md) · [阶段目录](./index.md) · [Nest 路线](../index.md)
