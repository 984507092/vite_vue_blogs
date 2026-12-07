---
title: Controller 控制器：路由输入与业务边界
description: 将前缀、方法、参数Pipe、DTO和Service连接为真实接口，分清注册、输入转换、业务错误和响应。
track: nest
stage: 09-HTTP框架与模块基础
order: 64
date: 2026-12-04
sources:
  - https://docs.nestjs.com/controllers
  - https://docs.nestjs.com/pipes
---

# Controller 控制器：路由输入与业务边界

<MechanismDiagram id="backend-http-input-response" title="HTTP 输入：字节限额、解析、契约和业务逐层推进" />

**读图：** 请求先匹配方法与路径，检查媒体类型并受限读取真实正文，随后解码、解析和运行时验证，最后才执行业务。左列箭头是正常处理依赖，右列为可在发头前返回的受控错误；业务开始流式响应之后不能再改成 JSON 错误状态。块边界不是 JSON 边界，Content-Length 也不能代替实际字节计数；停止缓存与是否继续排空、何时关闭连接是另外的资源政策。

## 控制器拥有哪一段责任

前置是装饰器、模块与HTTP方法。目标是写出从协议输入到服务调用的薄控制器，说明类前缀、方法路径和全局前缀如何合成。Controller负责把某个请求入口映射到处理方法，组织参数与输出；它通常不应同时负责SQL、密码算法、重试队列和所有业务规则，否则每个入口都会复制同一套逻辑。

本包全局前缀api、类前缀notes、方法路径:id组合为/api/notes/:id。@Get和@Post决定方法，参数装饰器决定来源。仅给类加@Controller不等于路由已注册；所属Module必须把它放进controllers，且该模块必须从应用根可达。文件名叫controller并没有特殊加载魔法。

## 传输层输入先建立类型证据

路径文本先由ParseIntPipe转换，非法文本产生400。转换成整数后再交给NotesService检查资源存在；合法但缺失产生404。这样能区分输入协议错误和业务缺失，不需要控制器把所有异常捕获后统一改成“读取失败”。错误映射应保持稳定，内部原因仍可记录以便排查。

```ts
@Controller('notes')
export class NotesController {
  constructor(private readonly service: NotesService, private readonly clock: ClockService) {}
  @Get()
  list() { return this.service.list() }
  @Get(':id')
  read(@Param('id', ParseIntPipe) id: number) { return this.service.read(id) }
  @Post()
  add(@Body() dto: CreateNoteDto) { return this.service.add(dto.title) }
}
```

这是完整实现中的业务部分，额外clock/context演示路由在包内保留。CreateNoteDto是真实类，含字符串、长度和清洗规则，由全局ValidationPipe处理。给@Body参数写一个接口不会自动恢复运行时约束；控制器签名中的类型与实际输入验证必须有明确连接。

## 路由组织与方法顺序

静态子路径clock、context与参数路径:id可能竞争，包内将具体路由放在参数路由前并真实测试。不要假设框架一定会按你想象的业务优先级重排路径。增加搜索、导出等入口时，核对和动态资源编号是否冲突，特别是迁移适配器或升级路径库后。

控制器方法返回普通对象，Nest负责序列化与HTTP写出。直接操作宿主Response则改变了这项责任，需要明确状态、头部与结束，不能与普通返回无意混用。控制器也不应在构造函数里读取某个当前请求，因为默认控制器可被多个请求共享；一次输入应通过参数或准确上下文传递。

## 完整真实请求

下载 [实验包](/learning/http-frameworks-lab.zip)，`npm ci`、`npm run build` 后执行 `node lessons/lesson-13.mjs`。脚本使用同包应用工厂，真实启动并关闭HTTP服务。

```js
import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('express', async base => {
  assert.deepEqual(await (await fetch(`${base}/api/notes/1`)).json(), { id: 1, title: 'seed' })
  assert.equal((await fetch(`${base}/api/notes/absent`)).status, 400)
  assert.equal((await fetch(`${base}/api/notes/999`)).status, 404)
  console.log('controller mapping, parameter pipe and service errors verified')
})
```

输入分别为存在编号、非法文本和缺失编号，预期200、400、404。编号一来自异步仓库的初始化，证明请求经过真实DI服务，不是控制器里写死所有响应。测试仍然只使用单应用内存仓库，重启不保留；它没有实现账号、跨用户权限或数据库事务，不能把路径编号存在当授权成功。

## 让控制器保持可交接

当同一业务将来从定时任务或消息入口调用时，放在服务中的规则可以复用，HTTP参数转换仍留在控制器。若把request、response一直传到深层仓库，业务会绑定宿主，测试和迁移都更困难。优先传必要的业务值与已验证主体，不传整个网络对象当万能上下文。

服务错误需要映射为合适公开协议，但不是所有错误都应变成NotFound。数据库故障、输入非法和资源缺失含义不同，错误码会影响客户端重试。隐藏内部堆栈与保留诊断原因可以同时做到；不能为了“统一格式”抹掉全部语义。返回的对象也应是公开模型，不直接暴露含敏感字段的内部实体。

练习设计一个GET列表的limit参数，写明来源、默认、范围、Pipe与服务契约，不要求扩展生产分页系统。再去掉根模块对功能模块的导入，预测路由会发生什么，恢复后重跑。验收画出前缀组合、模块可达性和输入到服务的链路，给出三个状态的实际证据。参考：[Nest Controllers](https://docs.nestjs.com/controllers)。

[上一课](./12-Nest装饰器执行与反射.md) · [下一课](./14-Service与Provider.md) · [阶段目录](./index.md)
