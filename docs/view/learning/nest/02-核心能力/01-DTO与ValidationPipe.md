---
title: "DTO 与 ValidationPipe"
description: "使用运行时DTO类、白名单和显式转换验证HTTP输入。"
track: "NestJS"
stage: "02-核心能力"
order: 7
date: 2026-12-04
sources:
  - https://docs.nestjs.com/application/validation.md
---

# DTO 与 ValidationPipe

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 目标与前置

已经理解TypeScript类型擦除。本课把输入规则接到真实请求边界，拒绝空标题、错误类型和额外属性。DTO是传输数据结构，不是数据库实体；字段进入DTO前来自不可信网络。

本路线使用class-validator和class-transformer的类装饰器方案。Nest12也有其他schema校验方式，但课程固定一种，避免初学时把几套API混写。仅定义DTO类不会校验，必须安装并启用ValidationPipe；下载包已固定依赖。

## 在练习应用运行校验

替换练习副本src/main.ts：

```ts
import 'reflect-metadata';
import { Body, Controller, Module, Post, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

class CreateNoteDto {
  @Transform(({value}: {value:unknown})=>typeof value==='string'?value.trim():value)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title!: string;
}
@Controller('notes')
class NotesController {
  @Post()
  create(@Body() input: CreateNoteDto) { return {title:input.title,persisted:false}; }
}
@Module({controllers:[NotesController]})
class AppModule {}
const app=await NestFactory.create(AppModule);
app.useGlobalPipes(new ValidationPipe({
  transform:true,whitelist:true,forbidNonWhitelisted:true,forbidUnknownValues:true
}));
await app.listen(3200,'127.0.0.1');
```

运行npm run build和npm start。PowerShell：

```powershell
Invoke-RestMethod http://127.0.0.1:3200/notes -Method Post -ContentType 'application/json' -Body '{"title":"  Nest  "}'
curl.exe -i -X POST http://127.0.0.1:3200/notes -H "Content-Type: application/json" --data-binary '{"title":" "}'
curl.exe -i -X POST http://127.0.0.1:3200/notes -H "Content-Type: application/json" --data-binary '{"title":"ok","ownerId":"forged"}'
```

第一项201且title去空格；后两项400。仍是回显实验，无持久化。遇到Windows终端对引号处理不同，改用Invoke-RestMethod的-Body字符串或保存UTF-8 JSON文件后curl --data-binary @file.json。

## 四个选项分别负责什么

transform把纯对象变成DTO实例，配合显式@Type完成数字转换；whitelist只保留有校验装饰器的字段；forbidNonWhitelisted改为拒绝额外字段，而不是悄悄丢弃；forbidUnknownValues拒绝无法正确匹配验证对象的输入。它们不能代替请求体大小限制，项目另设32KiB。

interface在运行时不存在，Body参数不能只标interface。UpdateArticleDto使用PartialType复用规则，但空更新还要服务显式拒绝；可选字段的null语义也应测试，不能一概认为optional等于任意值合法。

## 练习与验收

给DTO加可选正文，长度上限2000，并验证数字正文被拒绝。测试空白、超长、未知ownerId、正常中文四类输入。验收时解释“编译通过”与“恶意HTTP被拒绝”是不同证据；不要只在Swagger表单前端做校验。

## 请求进入DTO前后发生了什么

网络正文先由适配器解析成普通对象，框架根据方法参数的运行时类型找到DTO类，再由管道执行转换和验证。类型标注在这里不是全部规则，真正的长度、格式与数组限制来自装饰器。若只写接口，运行时没有构造函数信息；若只定义类却没启用管道，规则也不会自动执行。

转换和验证各自有风险。把所有字符串都隐式变数字，可能让空串变零或把某些含糊值接受；本路线对分页显式标注数字转换，再用整数与范围规则拒绝。布尔值也不能直接用普通真假转换，非空的“假”文本仍可能变真。输入边界应宁可清晰拒绝，也不做读者猜不到的宽松修复。

规范化必须先有业务政策。标题可去首尾空白再检查非空，正文通常保留格式，标签可按约定去空格和去重。不要为了安全把所有特殊字符删除，用户代码与自然语言会被损坏；正确展示仍需上下文转义。校验不是内容审查或权限系统。

## 白名单、可选与空值细节

白名单依据验证元数据识别允许属性，只有文档装饰器或普通类型标注不一定足够。拒绝未知字段有助于发现拼写和批量赋值，不让拥有者、内部状态或模型密钥混入实体。验证后服务仍只使用允许字段，不把整个请求对象无条件铺进数据库。

可选通常涉及缺失与空值的跳过语义，不能假设和业务局部更新完全一致。创建标题必填，修改标题可省略但若提供则必须有效；显式空值是否允许要测试。映射类型减少重复规则，但不会自动拒绝空更新，也不会知道“至少一个字段”这种用例需求，服务需补不变量。

数组验证既检查数组本身，也检查每项。只验证数组类型会允许数字、嵌套对象或巨大字符串；只限制项数又挡不住每项很大。嵌套对象还需要转换与递归验证规则，不是给父字段写一个对象类型就结束。请求总字节、字段长度和项数共同限制资源。

## 错误怎样形成可用响应

结构错误通常是客户端错误，返回字段信息帮助修正；消息可能是数组，统一过滤器应保留合理形状，而不是把它强制转成毫无意义的字符串。不要回显密码或完整敏感输入，错误字段名足以定位。内部数据库故障不应伪装成DTO错误，否则用户会反复改无关内容。

管道在控制器之前运行，但认证Guard常更早；无token加坏正文得到认证失败，不能据此说DTO没生效。测试要先满足身份，再单独破坏某字段，保证失败原因唯一。对超过解析器体积的请求，甚至可能还没到DTO，这也是正常层次。

## DTO与实体为什么要分开

数据库实体可能含密码哈希、拥有者、审计时间和软删状态，输入DTO不应该全部开放；返回DTO又可能需要隐藏内部字段。用同一个类承担存储、输入和输出，容易无意泄露或允许修改。清晰传输对象让接口变化与表变化可分别审查。

校验唯一邮箱不能只写一个异步查询装饰器就认为安全，并发注册仍可能同时通过；数据库唯一约束才是最终竞争保护。DTO负责局部结构，服务和数据库负责状态与事务，边界清楚才能处理冲突码。

## 练习验收

列缺失、空串、空白、空值、错误类型、超长、额外字段和正常中文八组输入，先写期望再请求。数组补一项数字和一项超长文本，确认逐项规则。修改DTO后同步Swagger与测试，不让文档长度和实际限制不同。

通过标准是能解释转换前普通对象、转换后实例、验证规则与服务不变量四层，知道编译成功、Swagger显示和恶意请求被拒绝分别是什么证据。

## 继续学习

[上一课](../08-请求与生命周期/05-自定义参数装饰器.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../02-核心能力/02-Pipe参数转换.md)

