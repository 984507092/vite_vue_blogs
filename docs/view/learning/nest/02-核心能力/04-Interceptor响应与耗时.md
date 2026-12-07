---
title: "Interceptor 响应与耗时"
description: "用RxJS包装成功结果和观测耗时，理解响应空体和流式接口边界。"
track: "NestJS"
stage: "02-核心能力"
order: 10
date: 2026-12-04
sources:
  - https://docs.nestjs.com/interceptors.md
---

# Interceptor 响应与耗时

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

前置DI和请求生命周期。本课理解Interceptor包围处理器执行，既能在之前建立上下文，也能在返回Observable上变换结果。适合统一data包装、日志耗时或缓存协调，不是输入DTO校验或身份认证的替代。

Nest的next.handle返回Observable；不要把它当普通Promise直接await后认为拿到业务对象。map转换成功值，finalize在完成或错误时执行收尾。

## 可运行拦截器

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { Controller, Get, Injectable, Module } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { finalize, map } from 'rxjs';

@Injectable()
class EnvelopeInterceptor implements NestInterceptor {
  intercept(context:ExecutionContext,next:CallHandler) {
    const started=performance.now();
    return next.handle().pipe(
      map((data:unknown)=>({data})),
      finalize(()=>console.log('耗时ms',Math.round(performance.now()-started)))
    );
  }
}
@Controller('hello')
class HelloController {
  @Get()
  read() { return {message:'Nest'}; }
}
@Module({controllers:[HelloController]})
class AppModule {}
const app=await NestFactory.create(AppModule);
app.useGlobalInterceptors(new EnvelopeInterceptor());
await app.listen(3200,'127.0.0.1');
```

执行build/start，GET /hello，预期为 `{"data":{"message":"Nest"}}`，终端打印耗时。将处理器改成抛异常时，finalize仍会执行，map不会把错误伪装成成功data。

## 完整项目的包装约定

ResponseInterceptor增加服务生成requestId并返回{data,requestId}。分页实际内容在data内的items/total/page/limit；前端不能按Node路线的顶层data数组去读，这是两套明示契约。

DELETE204无正文，虽然方法可返回undefined，HTTP层仍应保持空体。下载项目测试验证204，客户端不能无条件json。文件下载、HTML、SSE和原始流不适合强行包JSON，扩展这些接口时要选择性跳过包装并验证内容类型；本知识库只提供JSON与Swagger，不能把统一拦截器推广到所有协议。

## 练习与验收

在data中返回数组，确认包装仍只有一层；故意让控制器也返回{data:...}观察双层，然后恢复控制器返回原始业务对象。验收能指出谁负责包装，避免控制器与拦截器重复。

若用new方式注册的拦截器需要注入服务，应改成APP_INTERCEPTOR或从容器获取，不要期待手动new自动DI。本例无依赖所以可直接构造，项目requestId也不需要外部服务。

## 拦截器包围的是什么

处理器返回的异步结果被框架转换为可观察流，拦截器可以在调用前建立上下文，在结果经过时变换，也能在结束时观测。它适合横切关注点：统一包装、受控日志、缓存协调和耗时。它不应替代输入验证或登录检查，因为执行时机与职责不同。

映射只处理成功值，异常沿错误通道传播；结束钩子无论成功、失败或取消都可能执行，但“结束”不等于业务成功。若在结束时统一打印成功日志，会误报失败请求。需要分别记录终态，并理解HTTP写完、客户端收到、数据库提交是不同事件。

可观察流不是普通承诺。错误地直接等待一个流对象，可能得到的是对象本身而非业务结果；随意订阅又可能启动第二次执行或失去框架取消管理。沿标准调用链返回组合后的流，让框架拥有订阅，避免隐蔽副作用。

## 统一包装的契约代价

成功包装使客户端有固定入口，但分页、下载、HTML和SSE不同。分页可以把业务页对象放进数据字段；文件和事件流不能无差别再包JSON。控制器返回原始业务值，拦截器包装一次，避免双层数据字段。测试检查实际响应结构，不仅检查方法返回值。

无正文状态仍应没有正文。拦截器把未定义值包装成对象，适配器可能根据状态抑制发送，但不要依赖偶然行为，明确测试删除接口。错误统一由Filter处理，不能在拦截器捕获后返回一个错误对象却保持成功状态，这会破坏协议语义。

如果后续生成强类型客户端，需要响应规格描述包装，不能只给输入DTO写文档。请求标识可放头部与正文，保持一致；别让控制器和拦截器各生成不同标识，日志关联就断了。

## 注入方式与生命周期

手动新建的拦截器不会自动获得容器依赖。无依赖教学例可以这样注册，有配置、日志服务或缓存时通过容器提供全局拦截器，或从容器获取实例。不要因为编辑器允许构造参数可选，就让运行时缺依赖后静默禁用功能。

单例拦截器不能把当前请求存到实例字段，多个请求会交错。开始时间和请求标识放方法局部或受控异步上下文；共享缓存则要明确键、容量和权限范围。缓存若只按URL忽略用户，可能把Alice响应返回Bob，横切功能也有数据权限责任。

## 性能观测的边界

处理器耗时不等于网络端到端时间，序列化和下游发送可能在观测范围之外；流接口尤其持续很久。指标名称要准确，避免把“业务处理结束”当“用户收到”。当前项目基本耗时用于定位，不是完整分布式追踪。

大量逐字delta日志会放大开销并泄露内容，默认只记请求级状态与用量摘要。缓存和压缩也需基于真实场景验证，不因为拦截器很容易加就全部启用。优化应证明减少什么成本且不破坏契约。

## 练习与验收

返回对象、数组、空值、抛异常与删除五种结果，核对包装与状态。给SSE单独路由，确认没有普通包裹；给拦截器增加依赖，通过容器注册验证。故意双重包装一次让测试变红再恢复。

验收能说明调用前、成功映射、错误与结束四种时机，知道哪层拥有订阅和响应。统一不是强迫所有内容相同，而是让每种协议有稳定可验证规则。

## 继续学习

[上一课](../02-核心能力/03-Guard认证边界.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../02-核心能力/05-Filter统一异常.md)

