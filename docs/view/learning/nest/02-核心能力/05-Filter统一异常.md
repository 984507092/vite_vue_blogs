---
title: "Filter 统一异常响应"
description: "区分HttpException与系统异常，生成受控错误格式并避免泄露内部细节。"
track: "NestJS"
stage: "02-核心能力"
order: 11
date: 2026-12-04
sources:
  - https://docs.nestjs.com/exception-filters.md
---

# Filter 统一异常响应

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

前置Interceptor。本课让错误响应和成功响应各有清晰契约。Filter处理抛出的异常，不负责验证所有输入；Pipe、Guard、Service可以抛不同HttpException，由Filter统一转换。

预期输入错误保留合适状态和可读信息；未知数据库或系统异常返回500通用消息。把原始SQL、文件绝对路径和堆栈直接返回客户端，会泄露内部实现；内部则需受控记录以便诊断。

## 完整可运行Filter

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { BadRequestException, Catch, Controller, Get, HttpException, Module } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Response } from 'express';

@Catch()
class LessonFilter implements ExceptionFilter {
  catch(exception:unknown,host:ArgumentsHost) {
    const response=host.switchToHttp().getResponse<Response>();
    const known=exception instanceof HttpException;
    const status=known?exception.getStatus():500;
    const message=known?exception.getResponse():'内部错误';
    response.status(status).json({error:{status,message}});
  }
}
@Controller('fail')
class FailureController {
  @Get('input')
  input() { throw new BadRequestException('标题不能为空'); }
  @Get('system')
  system() { throw new Error('数据库路径等内部细节'); }
}
@Module({controllers:[FailureController]})
class AppModule {}
const app=await NestFactory.create(AppModule);
app.useGlobalFilters(new LessonFilter());
await app.listen(3200,'127.0.0.1');
```

build/start后访问/fail/input应400，/fail/system应500且不出现内部细节。这里message可能是HttpException返回对象，完整项目会提取message或数组，形成稳定JSON结构并带requestId。

## 什么情况不能再发JSON

如果响应头和正文已开始发送，后续流异常不能重新设置状态并发一份JSON。要记录、关闭连接或按协议传递失败。当前项目JSON处理器返回后才发送，适合这个Filter；将来增加下载和SSE时需单独处理。

Express JSON解析器的体积超限或坏JSON可能不是普通HttpException。项目识别entity.too.large与entity.parse.failed映射413/400，不能把全部解析失败都当500。

## 练习与验收

增加GET /fail/missing抛NotFoundException，预期404。再用完整项目发送坏JSON、超大请求，验证400和413的错误格式。验收能解释Filter与Interceptor的区别：成功变换和异常转换是不同职责；异常不可统一吞成200。

公共错误脱敏不表示内部不需要日志。正式运行应为500配置受控堆栈和关联id上报；教学项目目前仅有基本日志，不宣称具备完整可观测性。

## 异常转换不等于异常被解决

过滤器把内部失败映射为外部协议结果，让调用方知道状态与可行动消息。它不会自动回滚已经发生的文件或远端副作用，也不会修好数据库。事务在服务层保证，清理在资源拥有者完成，过滤器只负责最后表达。把这些职责都塞进一个捕获所有异常的类，会让故障更隐蔽。

已知框架异常带状态和响应，未知异常默认服务器失败。不能根据错误消息里是否含某个中文词判断状态，那会随文案变化出错。业务错误可用明确类型或稳定码，系统错误保留内部原因，对外不暴露SQL、路径与凭证。受控消息与内部诊断是两份不同视图。

捕获后返回成功状态的错误对象，虽然前端可能“能显示”，却会误导缓存、监控与通用客户端。失败状态应真实反映协议，流式已经发头则用事件终态另行表达，不通过假成功统一一切。错误契约包含状态、内容类型、结构和关联标识。

## 解析器错误与业务错误

坏JSON和体积超限可能由适配器中间件产生，不一定是框架标准异常。过滤器需识别受控类型并映射客户端状态，未知解析对象不能直接序列化。只处理控制器抛错却漏掉正文解析，会让同类输入得到两种不一致格式；真实HTTP测试能抓住，而手调服务方法看不到。

输入验证错误可能包含多个字段消息，保留数组有助于表单提示；不要直接转字符串造成难读内容。敏感字段不回显原值，尤其密码和模型密钥。某些资源无权与不存在统一响应，是隐私政策，内部仍可记录必要审计，不能在错误细节又把隐藏信息泄露。

## 响应已经开始时怎么办

普通JSON通常在业务完成后一次发送，过滤器还能决定状态；下载和SSE可能已发出部分内容，再写头会报错或破坏协议。先检查发送状态，按当前协议终止或发受控事件，并记录请求标识。不能把一段JSON拼在文件末尾，客户端会得到损坏文件却可能状态仍成功。

流的成功需要独立终态或完整性校验。AI客户端必须看到完成事件，提前关闭算失败；文件可结合长度、摘要或应用协议。过滤器不应假装所有响应都还能重新开始。设计新路由时先选择响应方式，再决定错误边界。

## 日志与恢复策略

公共错误给用户行动建议，内部日志给维护者因果信息，二者通过标识关联。只记错误名字可能不足以调查复杂系统，生产需受控堆栈与追踪；但把原始错误对象全部打印又可能含请求配置和密钥。选择必要字段并对敏感内容处理，而不是在可观测性与隐私之间简单二选一。

是否重试由用例和外部系统语义决定，过滤器不能对所有异常自动重做。创建可能已经提交、模型可能已计费、邮件可能已发送；无幂等就重试可能重复副作用。过滤器可以表达暂时失败，不自动替业务保证恢复。

## 深入练习与验收

测试控制器主动客户端错误、未知系统错误、坏JSON、超限、验证数组消息和流中途失败。每项检查状态、结构、无敏感内容、请求标识和清理效果。故意让过滤器也处理已结束响应，观察错误后修回明确分支。

验收能解释失败发生处、事务责任、清理责任、外部表达和内部诊断各在哪里。一个捕获所有异常后不再报错的程序，不等于可靠；错误被看见且不造成隐性数据损坏才是目标。

## 继续学习

[上一课](../02-核心能力/04-Interceptor响应与耗时.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../02-核心能力/06-配置与启动校验.md)

