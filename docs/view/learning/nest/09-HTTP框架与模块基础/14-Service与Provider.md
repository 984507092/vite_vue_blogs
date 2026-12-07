---
title: Service 与 Provider：业务对象与容器契约
description: 区分服务职责、提供者注册和token身份，用真实容器共享实例连接直接调用与HTTP调用。
track: nest
stage: 09-HTTP框架与模块基础
order: 65
date: 2026-12-04
sources:
  - https://docs.nestjs.com/providers
  - https://docs.nestjs.com/fundamentals/custom-providers
---

# Service 与 Provider：业务对象与容器契约

<MechanismDiagram id="nest-provider-resolution" title="Nest DI：符号、注册与模块可见性三层关系" />

**读图：** 左列的消费者声明运行时 token，容器先在当前模块定位注册，再沿 imports 查找被 exports 公开的提供者。右列的类、值、工厂或别名用于创建或取得目标实例，实例再交给消费者。箭头表示依赖解析，不是 HTTP 请求顺序。接口类型运行时已被擦除，需要显式 token；重复注册类也可能得到另一份实例，不能用同名推导同身份。

## 两个词描述不同维度

前置是类、构造函数与Controller。目标是分清Service描述业务职责，Provider描述容器如何提供一个依赖。名为NotesService的类通常承载笔记用例；把它注册为Provider后，Nest可以创建、注入并管理它。Provider还可以是值、工厂或别名，不是所有Provider都必须命名为Service，也不是文件名带service就自动进入容器。

@Injectable提供可供框架读取的描述，模块providers建立实际注册，构造函数声明依赖。少了注册、token不一致或模块不可见，容器就无法解析。不要在控制器里手动new服务当作修复，这样可能绕开异步初始化、注入的仓库和生命周期，制造另一份看似相同却不共享数据的对象。

## 用接口表达业务，用token建立运行关系

NotesService依赖NotesRepository接口，但接口在运行时不存在，所以使用共享REPOSITORY Symbol作为token。类型描述需要哪些方法，token标识到容器注册的哪项值，二者协同但不可替代。Symbol文字相同不代表身份相同，注册与@Inject必须导入同一个值；不要在两处分别Symbol('REPOSITORY')。

```ts
@Injectable()
export class NotesService {
  constructor(@Inject(REPOSITORY) private readonly repository: NotesRepository) {}
  list() { return { ready: this.repository.ready, items: this.repository.list() } }
  read(id: number) {
    const note = this.repository.list().find(item => item.id === id)
    if (!note) throw new NotFoundException('note_not_found')
    return note
  }
  add(title: string) { return this.repository.add(title) }
}
```

服务不接收HTTP response，不自己监听端口。它调用仓库、表达资源不存在，并形成公开业务结果。这里为了小型Nest教学直接使用框架异常；更严格的领域分层可以定义业务错误再在入口映射，不能把一种组织选择当成所有项目唯一规则。关键是让调用关系和错误语义能被检查。

## 共享对象不等于共享当前用户

默认Provider常被多个请求复用，这使无状态服务和连接资源易于共享，但当前用户、当前响应或临时事务不该放成随意可变字段。即使JavaScript顺序执行回调，await之间也可能发生请求交错。将已验证owner作为显式参数通常比维护一个currentUser字段更清楚，作用域细节可接着看第八阶段。

仓库是独立依赖，可以在测试替换，也可以从内存演进为数据库。替换时要保留接口语义，例如读结果能否被外部修改、写入何时完成、失败是否部分生效。只要方法名一样并不足以证明实现可互换；内存立即返回与数据库提交有不同故障边界，需要相应测试。

## 完整实验：同一个容器实例

下载 [实验包](/learning/http-frameworks-lab.zip)，执行 `npm ci`、`npm run build` 后运行 `node lessons/lesson-14.mjs`。完整观察脚本通过真实app.get取得服务，再从HTTP读取其写入。

```js
import assert from 'node:assert/strict'
import { NotesService } from '../dist/src/nest-app.js'
import { withNest } from './support.mjs'
await withNest('express', async (base, app) => {
  const service = app.get(NotesService)
  assert.equal(service, app.get(NotesService))
  service.add('container-owned service')
  const body = await (await fetch(`${base}/api/notes/2`)).json()
  assert.deepEqual(body, { id: 2, title: 'container-owned service' })
  console.log('HTTP controller and direct container lookup share one provider')
})
```

预期两次获取身份相同，直接服务调用写入的第二条笔记可以由Controller读取。它证明当前应用里解析到同一提供者，并不证明多个进程共享同一个仓库。app.get在这里用于教学观察和测试，日常业务类通常应通过构造注入声明依赖，避免把容器查找变成隐藏的全局服务定位器。

## 排错与边界

依赖错误先看token、所属模块、导出导入和运行时类元数据，再看文件路径或类型导入。不要把所有Provider都标成全局解决可见性，也不要不断复制注册来消除报错。这样做可能让实例数量和资源拥有者更加混乱，后来连接关闭和测试隔离都难以解释。

服务字段持有缓存时，还要设置容量、权限键、过期和释放；共享Map不等于数据库。强制终止进程后内存写入消失，即使接口此前返回201，也不能宣传为已实现可靠持久化。本包明确把内存读写作为DI实验，而数据库迁移、事务和恢复由既有项目课程承担。

练习为仓库新增一个只读查询契约，说明服务与Controller各改什么；再设计一个值Provider和一个类Provider，解释为何都属于依赖提供方式。验收能画出类、token、注册、注入和业务调用五者关系，附上共享实例与HTTP读回的实际输出。参考：[自定义提供者](https://docs.nestjs.com/fundamentals/custom-providers)。

[上一课](./13-Controller控制器.md) · [下一课](./15-Module配置关系.md) · [阶段目录](./index.md)
