---
title: "Pipe 参数转换与边界"
description: "用ParseIntPipe和ParseUUIDPipe解析参数，理解Pipe只负责转换校验。"
track: "NestJS"
stage: "02-核心能力"
order: 8
date: 2026-12-04
sources:
  - https://docs.nestjs.com/pipes.md
---

# Pipe 参数转换与边界

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

前置DTO和ValidationPipe。本课针对路径与查询参数：URL里“12”是字符串，数据库可能需要数字；UUID需要格式检查。Pipe在控制器方法执行前转换或拒绝输入，适合参数局部规则，不适合认证或跨资源权限决策。

认证应由Guard判断，实体归属在服务/查询中约束；别在ParseUUIDPipe里顺便查用户身份。边界分清后错误更可解释。

## 可运行参数实验

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { Controller, DefaultValuePipe, Get, Module, Param, ParseIntPipe, ParseUUIDPipe, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Controller('inspect')
class InspectController {
  @Get('page')
  page(@Query('page',new DefaultValuePipe(1),new ParseIntPipe()) page:number) {
    return {page,type:typeof page};
  }
  @Get('uuid/:id')
  uuid(@Param('id',new ParseUUIDPipe()) identifier:string) {
    return {identifier};
  }
}
@Module({controllers:[InspectController]})
class AppModule {}
const app=await NestFactory.create(AppModule);
await app.listen(3200,'127.0.0.1');
```

build和start后：

```powershell
Invoke-RestMethod 'http://127.0.0.1:3200/inspect/page?page=2'
Invoke-RestMethod 'http://127.0.0.1:3200/inspect/page'
curl.exe -i 'http://127.0.0.1:3200/inspect/page?page=abc'
curl.exe -i 'http://127.0.0.1:3200/inspect/uuid/not-a-uuid'
```

预期page2且type为number，缺省1，非法数字和UUID400。ParseIntPipe解析整数不代表范围合法；page=-1仍需要Min约束。项目使用ListArticlesDto的@Type(()=>Number)、@IsInt、@Min、@Max组合限制范围。

## 自定义Pipe何时值得写

当多个控制器共享一个明确转换规则，可实现PipeTransform。例如去除空白后验证有限枚举；若仅一处字段规则，DTO装饰器通常更清楚。Pipe抛BadRequestException后由全局异常过滤器形成错误响应，不在Pipe里手写response.end。

局部Pipe顺序有意义：DefaultValuePipe先补缺省，再ParseIntPipe，否则缺失值可能先被拒绝。默认值和空字符串的区别应明确，客户端传page=并不一定等于没传。

## 练习与验收

增加GET /inspect/number/:id，用ParseIntPipe接收id，方法中再检查id>0，失败抛BadRequestException。比较abc与0的错误来源。最终项目查询DTO还要验收limit101、page0、重复参数，重复值数组应因整数校验失败。

验收能说明类型标注不会转换、Pipe不负责登录、格式有效不等于资源存在。遇到400先区分路由Pipe、DTO和服务业务拒绝，而不是统一关闭验证。

## 参数转换为什么放在处理器之前

路由和查询来自网址文本，服务若到处自行转换，会形成不同规则：一处接受尾部垃圾，一处把空串当零，一处忘记范围。管道把明确转换集中在边界，处理器得到已知类型或明确错误，核心逻辑不再反复猜输入表示。它不是为了多一层类，而是统一不变量。

默认值管道、解析管道和验证管道顺序有意义。先补缺失再解析，和先解析缺失再补不同；转换成功也不保证业务范围有效。负整数是整数但未必是合法页码，格式正确标识也未必存在。将语法、类型、范围和资源查找分开，错误更容易定位。

单个参数管道适合简单路径值，查询对象规则适合DTO。不要把十个查询参数分别在控制器里手动转换，再忘记重复参数或未知字段。复杂结构采用一个明确DTO，再在服务检查跨字段关系，边界更完整。不同适配器对重复查询可能返回数组，数字验证应拒绝而非隐式取一项。

## 自定义管道的输入输出契约

管道接收当前值及参数元数据，返回转换值或抛框架异常。返回异步结果时框架会等待，但不应为每个简单参数启动昂贵网络请求。数据库状态会变化，不能把所有业务查询塞到管道后假设服务无需检查；资源归属和事务仍属于用例层。

一个好管道只做一个可复用规则，例如有限枚举或受限标识。不要在转换页码时顺便认证、写审计和建立会话，隐藏副作用会让控制器读起来无法理解。规则只用一次且简单，DTO装饰器可能更清楚，抽象不是目标本身。

错误应使用适当客户端异常，保留稳定规则而不是原始内部堆栈。验证消息可以说明哪个参数不合法，不能把完整敏感查询值无条件反射。查询中也可能有私人搜索词，日志默认记录路径不含原始查询。

## 常见宽松解析陷阱

截取式整数解析可能接受带尾巴文本，小数转换可能舍弃部分值；业务若要求完整正整数，应先检查整个表示再验证安全范围。科学记号、前导符号、空白与超大数是否允许需要明确，不能把语言转换函数的偶然行为当产品规则。

唯一标识管道验证形态，不授权。攻击者提交合法他人标识仍会通过格式检查，服务查询必须同时限定当前用户。把不存在和无权统一成404是隐私政策，不是格式验证的能力。测试应分别覆盖形态非法、合法不存在和合法他人资源。

## 调试链路与验证方法

若得到400，先看请求是否命中预期路由，再看局部管道、全局DTO和服务校验；不要一遇错误就关闭全局验证。固定路径被动态路由截走时，参数错误只是表象，根因在路由设计。记录处理器是否进入，有助于定位，但日志不保存完整正文。

练习加一个枚举排序参数，只允许创建时间和标题，再将允许值映射到固定SQL排序字段，绝不直接拼用户字符串。这样能看到管道校验与数据库安全的连接：验证允许集合，服务选择固定表达式，两层各有职责。

## 验收要求

请求缺省、正常、零、负数、小数、巨大值、字母和重复值，记录是否转换、是否拒绝、错误来自哪里。服务内部收到的页码应为数字且在范围，而不是靠后续数组切片容忍异常值。最终能解释为什么类型标注不是转换，解析成功不是授权，管道不替代用例状态验证。

## 继续学习

[上一课](../02-核心能力/01-DTO与ValidationPipe.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../02-核心能力/03-Guard认证边界.md)

