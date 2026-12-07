---
title: "@Global模块：导入、导出与实例边界"
description: "用两个功能模块和两个独立应用验证全局可见性，理解注册、导出和共享实例的真实范围。"
track: nest
stage: 09-HTTP框架与模块基础
order: 70
date: 2026-12-04
sources:
  - https://docs.nestjs.com/modules
---

# @Global模块：导入、导出与实例边界

<MechanismDiagram id="nest-global" title="Nest 全局模块的可见性" />

**读图：** 根应用先导入一次全局模块，让它进入当前 Nest 容器。全局模块仍需在 exports 显式公开服务；其他功能模块才可以消费这些公开依赖。图中私有仓库不因为模块标成 Global 就自动公开，另一个 Nest 应用也不会共享这里的服务实例。代码层 import 只让符号可引用，容器层注册和导出才决定能否注入。

## 学习目标与前置

前置是[模块配置关系](./15-Module配置关系.md)与[共享模块](./16-FeatureModule与共享模块.md)。本课解释什么时候能少写重复imports，什么时候必须保留明确依赖。学完能够预测两个功能模块取得的实例身份，并说明另一个应用为什么仍有自己的实例。Global是Nest应用容器里的可见性策略，不是操作系统全局变量，更不是跨进程共享存储。

普通模块通过exports公开提供者，消费者通过imports导入。给模块加@Global以后，只要它已经进入应用模块图，它公开导出的能力就能被该应用其他模块使用，不必每处重复导入。装饰器不会扫描磁盘自动加载模块；根模块或合适的核心模块仍需导入一次，也不会把未导出的内部提供者全部暴露出去。

## 原理图解

按“根模块导入一次→全局模块注册→exports形成公开集合→两个功能消费者注入同一个注册”阅读关系。另一应用上下文应画在单独边框内；未exports的内部依赖停留在模块边框里。这里的箭头表达容器可见性，不表达HTTP调用，也不表示两台服务器自动同步内存。

## 完整模块与实际消费者

下载[HTTP实验包](/learning/http-frameworks-lab.zip)，根目录`npm ci`后`npm run build`。完整实现位于src/global-app.ts，两种功能模块都没有直接imports全局基础模块，却能注入其公开设置。

```ts
@Injectable()
export class GlobalSettings {
  readonly id = randomUUID()
  readonly titleLimit = 24
}
@Global()
@Module({
  providers: [GlobalSettings, TeachingAccessPolicy, GlobalExecutionState],
  exports: [GlobalSettings, TeachingAccessPolicy, GlobalExecutionState],
})
export class GlobalInfrastructureModule {}
```

根模块把GlobalInfrastructureModule、FirstFeatureModule和SecondFeatureModule一起导入。随机id用于观察对象身份，不是凭据或用户编号。真实项目可以用这个位置组织稳定配置、日志工厂或基础设施连接，但不应把每个业务服务都放进去，否则依赖关系难以从功能模块读出，测试替换也更容易互相影响。

## 完整可运行验证

执行`node lessons/lesson-19.mjs`。下面是该课例完整代码，真正创建两个Nest应用，发出HTTP请求，并额外验证未导出的依赖会导致启动失败。

```js
import assert from 'node:assert/strict'
import { createGlobalApp, GlobalSettings, TeachingAccessPolicy, inspectPrivateGlobalProvider } from '../dist/src/global-app.js'
const first = await createGlobalApp()
const second = await createGlobalApp()
try {
  await first.listen(0, '127.0.0.1')
  const base = await first.getUrl()
  const headers = { authorization: `Bearer ${first.get(TeachingAccessPolicy).credentialFor('reader')}` }
  const left = await (await fetch(`${base}/global/identity`, { headers })).json()
  const right = await (await fetch(`${base}/second/identity`, { headers })).json()
  assert.equal(left.data.id, right.data.id)
  assert.notEqual(first.get(GlobalSettings).id, second.get(GlobalSettings).id)
  await assert.rejects(inspectPrivateGlobalProvider(), /PrivateGlobalConsumer|PrivateGlobalDependency/)
  console.log('global exports shared within one app; private and other-app boundaries preserved')
} finally { await first.close(); await second.close() }
```

预期同一应用两入口id相同，两应用id不同，私有依赖启动被拒绝。这里的Bearer值来自应用内教学策略，只供证明请求确实经过全局Guard，不是生产登录服务。关闭两个应用，避免把第二个只初始化未监听的容器当成没有资源需要清理。

## 边界与常见误解

@Global不会让请求作用域变成单例，不会让两个重复注册天然合并，也不会改变多副本部署中的进程边界。若消费者又在自己的providers注册同一个类，可能得到另一项本地注册；看见名字相同不能判断对象一致。先检查token、模块导出和注册位置，再比较身份。

“全局可注入”和“全局请求增强器”也不同。导出一个Guard类，只是让容器能够解析它，不会自动保护全部路由；APP_GUARD或useGlobalGuards才负责全局绑定。下面四课逐项解释，避免把@Global当成所有HTTP行为的总开关。

连接池适合复用，但当前用户、当前请求正文和一次任务的取消句柄不应随意成为全局共享字段。默认单例仍可能在await之间被不同请求交错修改。状态需要明确所属请求、容量和清理，增加可见性不会增加并发正确性或持久性。

## 练习与验收

画出根模块、全局模块、两个功能模块和另一个应用五个节点，标明实际exports。预测删除根imports、删除exports、在消费者重复注册三种变化，再在隔离副本中验证并恢复。验收包含同应用共享、跨应用分离、私有提供者失败三项证据，能够说明何时显式imports更利于维护。参考：[全局模块](https://docs.nestjs.com/modules)。

[上一课](./18-装饰器工厂与元数据.md) · [下一课](./20-全局Pipe.md) · [阶段目录](./index.md) · [Nest路线](../index.md)
