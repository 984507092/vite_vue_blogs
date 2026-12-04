---
title: "环境与第一个 Nest 应用"
description: "固定Node24和Nest12工具链，启动最小应用，理解框架职责和编译入口。"
track: "NestJS"
stage: "01-环境与基础"
order: 1
date: 2026-12-04
sources:
  - https://docs.nestjs.com/first-steps.md
---

# 环境与第一个 Nest 应用

## 目标、前置与版本

先会JavaScript函数、模块、Promise和HTTP；未接触后端可先走Node路线。本课启动最小Nest应用，知道TypeScript要先编译，Controller处理路由，Module让框架发现组件。

官方当前运行下限是Node20.19或22.12+，CLI生成器另有更高要求；路线统一Node24 LTS，本地验证24.18.0。示例精确固定Nest12.6.3、TypeScript5.9.3，不使用随时变化的latest。Nest12依赖使用ESM，项目设置type=module和NodeNext。

## 建立可复制基线

[下载完整知识库API](/learning/nest-knowledge-api.zip)，解压到nest-lab。先保留一份原始包供项目阶段恢复。进入package.json所在目录：

```powershell
node --version
npm ci
npm run build
```

安装只影响此独立目录。为专注最小应用，将练习副本的src/main.ts替换为：

```ts
import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

@Controller('hello')
class HelloController {
  @Get()
  getHello() {
    return { message: '你好，Nest' };
  }
}

@Module({ controllers: [HelloController] })
class AppModule {}

const app = await NestFactory.create(AppModule);
await app.listen(3200, '127.0.0.1');
```

执行 `npm run build` 后 `npm start`。新终端执行 `Invoke-RestMethod http://127.0.0.1:3200/hello`，应返回message。由于替换的是最小main，本课不需要JWT_SECRET，也没有/api前缀；项目阶段恢复原始main后才启用完整配置。

## 理解启动链路

tsc读取tsconfig生成dist，Node运行dist/src/main.js。NestFactory建立容器，从AppModule扫描控制器和provider，再由Express适配器接入HTTP。装饰器是框架发现路由的元数据，不是另一个HTTP服务器。

不要直接用Node的类型擦除运行装饰器源码；类型擦除不等于本课依赖的装饰器元数据编译。也不要用tsx替代tsc后认为DI会完全一致。项目开启experimentalDecorators和emitDecoratorMetadata并导入reflect-metadata。

## 排查与验收

EADDRINUSE时确认端口归属或修改3200；GET404检查Controller路径和是否错误添加/api；修改源码无效先重新build，start只执行dist。

练习加GET /hello/version，返回固定lesson版本和process.versions.node。验收是从空解压目录npm ci、build、真实请求成功，能解释src与dist区别。本路线不会把“下载完整源码”当作已理解实现，后续逐层拆解并亲手修改。

## 框架到底替你做了什么

原生服务器需要自己建立路由表、调用处理器、传递依赖和组织异常。框架把这些重复机制集中起来，但不会替你定义业务规则。启动工厂读取根模块元数据，发现控制器和提供者，创建依赖图，解析构造函数参数，准备适配器，再开始监听。理解这个过程后，依赖错误和路由错误就不会混为一个“框架没启动”。

源码与运行产物是两个阶段。类型标注和装饰器源码先交给编译器，生成可运行模块；运行时执行产物并建立应用。编辑源码后直接启动旧产物，看起来服务正常却没有新功能，是最常见误判。开发观察命令是否自动编译要看脚本实际内容，不能靠名字猜测。

适配器把框架控制器接到具体HTTP实现。本文用默认适配器，底层仍有请求、响应、连接和头部限制；框架不会让已发送的响应头重新可修改，也不会让同步大循环不阻塞。标准库基础仍然重要，因为异常、流和退出最后都落到运行时机制。

## 为什么学习从最小应用开始

完整下载包方便重建，但第一次就看认证、数据库、工具循环会同时引入太多概念。练习副本替换入口，让你先看到一个模块和一个控制器如何产生真实路由，再逐步加服务与验证。它明确没有持久化，不能因为返回一个对象就算完成资源创建。

保留原始包是为了项目阶段恢复，而不是让你在同一目录反复删除文件猜状态。建议给每次练习记录改了哪个入口、当前有哪些路由、是否有全局前缀。最小应用的健康地址和完整项目不同，文档已说明；请求不存在时先核对当前运行版本，不立即重装依赖。

本地依赖与编译选项被清单和锁文件固定，避免全局工具版本改变行为。装饰器元数据依赖编译流程，直接换成另一个快速执行器可能让注入对象变成未定义。学习阶段先沿一条可验证工具链运行，再在理解差异后优化，不把速度工具当兼容性的保证。

## 运行故障按阶段定位

找不到命令是环境定位，找不到包是安装或目录，类型错误是编译，依赖无法解析是容器注册，端口占用是监听，路径不存在是路由。每个阶段有不同证据；只看到控制台有一段框架标识，不足以确认真正监听与业务可用。

启动失败应保留错误和非成功退出，不捕获后打印“启动成功”。配置或数据库初始化失败时不应继续接请求，避免第一次用户操作才暴露缺失。相反，运行中外部服务短暂失败需要请求边界处理，不能把每个业务错误都当全应用启动失败。

真实请求应检查状态、类型和字段，修改一个可识别返回值后重编译再访问，确认当前进程使用新产物。运行多个示例时分配不同端口，结束时核对具体进程，不把所有同名运行时批量终止。它们可能是其他项目。

## 更完整的入门练习

加一个返回运行版本与固定课程标识的端点，记录编译前后变化；故意写错导入、移除控制器注册、占用端口，各观察一次错误并恢复。将结果写成阶段表，指出请求还没到达哪一层。

最后从干净副本按说明重建，不借用上层目录包和全局编译器。验收不是“我知道框架是什么”，而是能解释入口、模块发现、依赖构造、适配器和监听的关系，知道一个对象返回到浏览器经过哪些步骤。这个基础会在后续接口、数据库和AI项目中反复使用。

## 继续学习

[本阶段](./index.md) · [路线总览](../index.md) · [下一课](../01-环境与基础/02-TypeScript类型与编译.md)

