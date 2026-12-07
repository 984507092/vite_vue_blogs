---
title: "DTO 与 ValidationPipe"
description: "把 TypeScript 类型与运行时验证分开，规范化输入并拒绝意外字段。"
track: fullstack
stage: "04-后端服务开发"
order: 5
date: 2026-12-07
sources:
  - https://docs.nestjs.com/application/validation
  - https://github.com/typestack/class-validator
  - https://github.com/typestack/class-transformer
---

# DTO 与 ValidationPipe

<MechanismDiagram id="fullstack-validation-normalization" title="输入边界：解析、允许字段与规范化各有顺序" />

**读图：** 从限制体积后的外部输入开始，JSON 解析只确认语法，接着执行字段类型、范围与未知字段策略。按契约补默认值并只规范化允许字段，构造内部 DTO，再由可信身份提供归属。幂等指纹在这些规则稳定后计算，才能让省略默认值与显式默认值重放一致。错误走右侧字段提示而不写数据；合法 DTO 仍不能证明资源权限、唯一性与事务成立，400 或 422 也应按各分支契约明确记录。

<MechanismDiagram id="typescript-compile-runtime-boundary" title="TypeScript 检查与运行时解析的边界" />

**读图：** 左列是项目构建与执行过程，类型检查建立静态约束，生成的 JavaScript 才进入运行环境；类型声明不会自动变成网络输入校验。右列从文件或接口的未知数据出发，经过真实解析器后才构造符合范围与字段规则的业务值。虚线连接数据接收，不表示检查器会在每次请求时重新执行。

DTO 描述跨请求边界传输的数据。TypeScript 类型检查发生在编译期，外部 JSON 不受它保护。把 `@Body()` 注解为某个类型，不代表字符串、空值和多余字段会被拒绝。前置是能编写 Controller；本课用 class DTO 加验证装饰器，让请求真正经过运行时规则。

## 从不可信 JSON 到合法输入

Nest 的 ValidationPipe 读取参数对应的类元数据，调用转换与校验库；使用 interface 时运行时没有对应类，无法完成同样的检查。示例已安装 class-validator 与 class-transformer。下面替换实验副本 `src/main.ts`，构建后启动，观察输入怎样被处理。

~~~typescript
import 'reflect-metadata';
import { Body, Controller, Module, Post, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Transform } from 'class-transformer';
import { IsIn, IsString, Length, MaxLength } from 'class-validator';

class CreateTaskDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString() @Length(1, 120)
  title!: string;
  @IsString() @MaxLength(10000)
  body = '';
  @IsIn(['todo', 'done'])
  status = 'todo';
}
@Controller('tasks')
class TasksController {
  @Post()
  inspect(@Body() input: CreateTaskDto) { return { input }; }
}
@Module({ controllers: [TasksController] })
class AppModule {}

async function main() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({
    transform: true, whitelist: true, forbidNonWhitelisted: true,
    transformOptions: { enableImplicitConversion: false },
  }));
  await app.listen(3201, '127.0.0.1');
}
void main();
~~~

向 `http://127.0.0.1:3201/tasks` POST `{"title":"  Learn Nest  "}`，预期 201，标题变成 `Learn Nest`，正文为空串，状态为 todo。POST 空白标题、数字标题或 `owner` 字段则预期 400。正文中的首尾空白按契约保留；字段规范化必须服务于明确规则，不能把所有文本一律 trim。

## 四个选项的真实差别

`transform` 让处理器获得转换后的 DTO 实例。`whitelist` 以验证装饰器定义允许保留的属性，只有类型注解却没有装饰器的属性不算白名单。`forbidNonWhitelisted` 将多余字段变成错误，避免客户端误以为 owner 或 version 已被接受。关闭隐式转换可以拒绝字符串数字，防止边界悄悄扩张。

默认值只应覆盖缺失字段。显式 `null` 不是“没传”，本例仍会拒绝。`@IsOptional` 会跳过 null 和 undefined 的验证，因此不能为了减少报错随意加在所有字段上。PATCH 要求 status 与正整数 version 同时存在，不能直接把创建 DTO 全部变成可选，否则很容易允许空更新或修改标题。

规范化后再计算幂等指纹，才能让省略默认值与显式提交默认值对应同一次意图。DTO 合法也不等于业务允许：任务是否属于当前用户、版本是否过期，必须在服务与数据库操作中判断。数据库约束继续保护绕过 HTTP 的写入，两层验证承担的风险不同。

字符长度与请求体字节数也不是一个限制。正文允许一万字符，不代表服务应该接收任意大的 JSON 再慢慢校验；请求解析器和网关还需要各自的体积上限。重复对象、深层结构和不支持的内容类型应在合适边界拒绝。这个示例只接收小型 JSON 任务，不提供文件上传，因此不能把 DTO 的正文限制当成上传大小策略。

## 练习与失败诊断

给实验逐项发送缺标题、空标题、超过长度、错误枚举、未知字段和显式 null，记录哪些请求被拒绝。若错误输入仍通过，检查是否启用了 Pipe、是否使用真正 class，以及处理器类型有没有被写成 `any`。仅创建 DTO 文件而未在参数上使用它，不会自动启用验证。

验收时恢复完整项目运行 `npm test`，确认非法输入后 GET 列表仍为空。Python 分支默认把模型验证错误表达为 422，本分支明确采用 Nest 的 400；跨栈比较应记录这个差别，同时保持字段含义与业务不变量一致。

先确定输入契约，再用合法与非法样本共同验证。

## 官方参考

[Nest 运行时校验](https://docs.nestjs.com/application/validation)、[class-validator](https://github.com/typestack/class-validator) 与[class-transformer](https://github.com/typestack/class-transformer) 提供选项和装饰器说明。

[课程目录](./index.md) · [下一课：Guard 认证与授权](./06-Guard认证与授权.md)
