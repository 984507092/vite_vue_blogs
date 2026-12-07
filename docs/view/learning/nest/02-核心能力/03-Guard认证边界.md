---
title: "Guard 认证边界"
description: "理解执行上下文与允许拒绝，在Guard中提取身份而非修改业务。"
track: "NestJS"
stage: "02-核心能力"
order: 9
date: 2026-12-04
sources:
  - https://docs.nestjs.com/guards.md
---

# Guard 认证边界

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 本课目标

前置控制器和DI。本课知道Guard负责判断请求能否进入处理器。它可以读取请求、路由元数据和注入服务，认证成功后设置可信身份。资源归属仍需要服务查询限定，不能认为“有token就能读任意id”。

执行链中Guard通常先于Pipe，因此无凭证请求可能先401，而不会先收到DTO400。这是边界顺序，不是校验失效。

## 独立的教学Guard

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { Controller, Get, Injectable, Module, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Injectable()
class LessonGuard implements CanActivate {
  canActivate(context:ExecutionContext) {
    const request=context.switchToHttp().getRequest<{headers:Record<string,string|undefined>}>();
    if(request.headers['x-lesson-key']!=='local-lesson') {
      throw new UnauthorizedException('缺少课程凭证');
    }
    return true;
  }
}
@Controller('protected')
@UseGuards(LessonGuard)
class ProtectedController {
  @Get()
  read() { return {message:'通过Guard'}; }
}
@Module({controllers:[ProtectedController],providers:[LessonGuard]})
class AppModule {}
const app=await NestFactory.create(AppModule);
await app.listen(3200,'127.0.0.1');
```

build/start后：

```powershell
curl.exe -i http://127.0.0.1:3200/protected
Invoke-RestMethod http://127.0.0.1:3200/protected -Headers @{'x-lesson-key'='local-lesson'}
```

预期无header401，正确header200。这是固定本地教学凭证，任何知道字串的人都能通过，不能当成用户系统或公开服务方案。后面的项目用签名JWT验证，不复用这个固定key。

## true、false和异常

返回true允许；返回false通常由框架生成403；明确缺失/失效认证更适合抛UnauthorizedException形成401。Guard不应把数据库错误吞成“无权”，否则实际故障被误分类。

ExecutionContext不是固定HTTP专用对象，GraphQL/WebSocket等场景需不同处理。当前课程只讨论HTTP，所以switchToHttp合理，不宣称此Guard能直接适配所有协议。

## 练习与验收

给控制器新增公共GET路由，通过拆分控制器或方法级UseGuards只保护需要的端点。验收无凭证不能进入保护处理器，公共端点仍可读。能说清认证识别“你是谁”，授权判断“你能做什么”，且不把header里自报的userId当可信身份。

项目课将由JwtAuthGuard验证签名、过期和算法，然后把sub写到request.user；Body不接受ownerId。

## 认证与授权在执行链中的位置

认证识别请求主体，授权判断主体能否执行某个动作。Guard适合在处理器前做入口判断，避免无凭证请求先调用模型或读取私人资料。它能读取上下文和元数据并注入服务，但不意味着所有细粒度数据权限都必须塞进Guard；资源查询通常仍在服务限定拥有者。

返回允许、返回拒绝和抛明确认证异常有不同响应语义。缺少或失效凭证通常是未认证，已认证但不满足角色通常是禁止；对他人私人资源可由服务返回不存在以减少泄露。政策必须一致，不能同一错误随代码分支随机变成不同状态。

Guard比参数验证更早时，无凭证坏输入优先得到认证失败，这是减少无用业务工作的合理顺序。测试DTO时要提供有效凭证，测试Guard时正文尽量合法，避免把某层未被执行误判为功能错误。生命周期顺序决定了证据含义。

## 凭证解析要严格而有限

授权头应按明确格式解析，不接受任意位置拼接的字符串。真实JWT需要验证签名、过期、算法及必要主体，读取内容不等于验证；静态教学key只适合本机演示。应用token与外部供应商密钥分开，后者从不让浏览器携带，否则用户可绕过费用和工具策略。

比较凭证需要避免不必要泄露与日志记录。常量时间比较前检查长度，错误文案不回显凭证；身份映射来自服务器受控配置，不从用户正文选择。长随机值比可猜教学字串可靠，但静态token仍缺撤销、设备管理和账号恢复，不能宣传为完整安全系统。

Cookie、Bearer和跨域有不同威胁。浏览器自动发送的凭证需要考虑跨站请求伪造，脚本可访问的存储又有跨站脚本风险；不能用某一种简单规则概括所有应用。当前教学采用显式Bearer、本机同源，正式账号设计按实际场景补充，不把跨域配置当认证。

## 资源权限必须跟到数据层

即使Guard确认Alice，控制器若把任意id交给不带owner条件的查询，仍会越权。服务方法显式接owner，数据库读取更新删除同时限定资源与owner，列表也限定。工具执行同样不能信模型参数中的owner，可信主体沿调用链传入。

角色权限只解决一部分。管理员、作者、读者可限制动作，但同一角色不同租户或资源仍需要数据范围；后续独立RBAC与ABAC课程分别展开。不要为了简单让所有登录用户都拥有读全部记录能力，再只在前端隐藏按钮。

## 元数据和复用

角色装饰器可以记录所需权限，Guard读取并判断；装饰器本身不执行授权。方法级和控制器级规则如何组合要定义清楚，公共端点是否跳过也需要测试。全局Guard有利于默认保护，但公共路由豁免不能过宽，尤其不能通过用户输入触发。

复杂策略应可独立测试，避免Guard变成同时查多表、写审计和调用外部服务的大函数。入口判断失败快速返回，系统故障不能吞成无权，否则权限服务断开时用户只看到莫名拒绝，运维无法区分。

## 练习与验收

用无凭证、错误凭证、有效凭证、有效但不够权限四组请求观察状态；再用两用户同资源标识测试数据层。确认失败时处理器未进入、工具未调用，日志无token。验收能从凭证到主体到资源条件画出完整链，知道Guard是入口边界而不是整个权限系统。

## 继续学习

[上一课](../02-核心能力/02-Pipe参数转换.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../02-核心能力/04-Interceptor响应与耗时.md)

