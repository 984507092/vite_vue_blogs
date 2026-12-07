---
title: "Controller 与请求参数"
description: "声明路由、获取路径查询和请求体，控制状态码并保持控制器轻量。"
track: "NestJS"
stage: "01-环境与基础"
order: 4
date: 2026-12-04
sources:
  - https://docs.nestjs.com/controllers.md
---

# Controller 与请求参数

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 学习目标

前置是装饰器。本课把HTTP语义映射到Nest控制器：@Param读路径，@Query读查询，@Body读JSON，@Post默认201。类型标注本身不会转换字符串，所以:id拿到的通常仍是文本。

Controller负责接入协议与调用服务，不宜直接写数据库事务、密码算法和文件读写。这样同一业务可由HTTP、队列或测试复用。

## 可运行控制器

将练习副本src/main.ts替换为：

```ts
import 'reflect-metadata';
import { Body, Controller, Get, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Controller('notes')
class NotesController {
  @Get()
  list(@Query('q') query = '') {
    return { receivedQuery: query };
  }
  @Get(':id')
  read(@Param('id') identifier: string) {
    return { id: identifier, type: typeof identifier };
  }
  @Post()
  create(@Body() input: unknown) {
    return { received: input, persisted: false };
  }
  @Post('preview')
  @HttpCode(200)
  preview(@Body() input: unknown) { return { preview: input }; }
}
@Module({controllers:[NotesController]})
class AppModule {}
const app=await NestFactory.create(AppModule);
await app.listen(3200,'127.0.0.1');
```

执行 `npm run build`、`npm start`，然后：

```powershell
Invoke-RestMethod 'http://127.0.0.1:3200/notes?q=Nest'
Invoke-RestMethod 'http://127.0.0.1:3200/notes/42'
curl.exe -i -X POST http://127.0.0.1:3200/notes -H "Content-Type: application/json" --data-binary '{}'
```

预期查询回显、id为字符串、创建状态201。这里故意返回persisted:false，接口仅回显，重启不保留，不把演示误称完整CRUD。

## 避免混用响应方式

常规Nest方法返回对象，框架序列化并发送；除非需要底层能力，先别注入@Res手动end。混用自动返回和手动响应可能让拦截器失效或请求悬挂。需要设置创建成功Location时可以用框架响应选项，但要清楚是否仍保持自动处理。

路径里固定/preview与动态/:id发生冲突时，注意HTTP方法和注册顺序。项目把集合和单条路由分清，DTO与Pipe进一步限制参数。

## 练习验收

增加GET /notes/:id/summary，返回identifier和summary文本；发送不同查询确认URL编码可还原中文。验收时查看状态码而非只看JSON。若请求404检查是否误带/api前缀，本阶段最小应用没有设置；若Body undefined，核对Content-Type和请求体。下一课将把内存状态从控制器移到provider。

## 一个处理器承担的协议责任

控制器把网络输入转换成用例调用，并把结果交回框架。它应知道路径、方法、状态与内容类型，但不需要知道SQL表细节或密码派生算法。这样后台任务也能使用相同服务，而不必伪造一个请求对象。将业务全部放控制器会让测试与复用都依赖HTTP。

路径参数指定某个对象，查询表达筛选，正文表达创建或修改，头部承载认证与协商。它们都来自客户端，不因为写在不同位置就更可信。类型标注不会把路径数字转换，也不会阻止正文多传拥有者，后续Pipe、DTO和Guard分别负责这些边界。

默认状态是框架约定，不一定等于你的业务。创建常用新建状态，登录返回成功状态，删除无正文；如果一个提交只排队未完成，应考虑已接受而非已完成。接口要把动作实际完成到哪一步说明白，不让客户端把收到任务标识误认为文件已经导出。

## 自动返回与手动响应的选择

普通方法返回对象，框架负责序列化和结束，最容易保持拦截器与过滤器一致。手动注入响应对象意味着你需要管理发送时刻、头部和结束；忘记结束会悬挂，结束后又返回会造成混乱。只需修改头时可选择保留自动处理的模式，而不是全面接管。

流式聊天和文件下载确实需要更细控制，但不能把普通JSON包装无差别套到流。响应类型应在路由设计时明确，错误也按头是否已发送分层。框架方法名相同，不代表所有处理器都适合同一种返回抽象。

控制器里的异步方法必须等待服务结果，让错误沿框架链传播。启动一个后台承诺后立即返回成功，会让后续失败脱离请求边界；若业务本来就是后台任务，则返回任务标识与可查询状态，并设计持久队列，不靠一个未等待函数假装任务系统。

## 路由声明如何避免歧义

固定子路径和动态标识可能争用，先设计资源层级，再考虑声明顺序。路径匹配成功后参数校验失败，不保证会继续尝试另一处理器；不要用这种幻想解决冲突。尾斜杠、大小写和编码政策也应按适配器实测，尤其经过代理部署后。

全局前缀和控制器前缀会组合，重复添加容易出现多一段路径。文档、Swagger与客户端使用同一实际URL，测试真实请求，而不是只检查装饰器字符串。完整项目与最小练习的前缀不同，启动时记录当前模式能减少误判。

## 输入输出的调试方法

先用显示头部的客户端查看方法、状态与内容类型，再检查正文。若框架收到的正文为空，核对媒体类型和客户端编码；若路径标识为字符串，这是正常，需要Pipe转换而不是在服务里到处隐式加号；若字段未出现，检查DTO白名单和实际序列化内容。

错误返回不应反射完整私人输入，尤其登录和模型请求。对外简洁消息配请求标识，内部受控日志保留阶段。请求对象很大且含连接引用，不要保存到单例数组当历史，否则造成隐私和内存泄漏。

## 练习与验收

设计集合、详情、预览和删除四条接口，写出方法、输入位置、返回状态与正文类型。分别发送正常、错误方法、缺字段和未知资源请求，解释产生结果的层。再将业务移入服务，HTTP测试保持不变。验收能说明控制器为什么轻、哪些协议责任仍不能外包给服务，以及什么时候必须手动拥有响应。

## 继续学习

[上一课](../01-环境与基础/03-类装饰器与元数据.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../01-环境与基础/05-Provider与依赖注入.md)

