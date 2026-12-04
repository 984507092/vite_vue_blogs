---
title: "NestJS 02-核心能力"
description: "掌握DTO、Pipe、Guard、Interceptor、Filter与配置边界。"
track: "NestJS"
stage: "02-核心能力"
order: 0
date: 2026-12-04
sources:
  - https://docs.nestjs.com/first-steps.md
---

# NestJS 02-核心能力

## 阶段目标与前置

掌握DTO、Pipe、Guard、Interceptor、Filter与配置边界。先完成上一阶段的六课与练习，再继续本阶段；缺少前置时回到总路线定位相关知识。此页为阶段导航，六篇编号文件才是知识点，不把索引算成课程数量。

## 按顺序学习

1. [DTO与ValidationPipe](./01-DTO与ValidationPipe.md)
2. [Pipe参数转换](./02-Pipe参数转换.md)
3. [Guard认证边界](./03-Guard认证边界.md)
4. [Interceptor响应与耗时](./04-Interceptor响应与耗时.md)
5. [Filter统一异常](./05-Filter统一异常.md)
6. [配置与启动校验](./06-配置与启动校验.md)

## 本阶段产出

非法输入和无效认证被正确拒绝，响应结构可预测。每课先复制并运行代码，再主动制造一个失败输入，记录预期与实际。只看输出截图不够，还要能解释输入从哪里来、被哪一层处理、失败如何传播。命令默认在对应练习目录执行，完整项目阶段再使用下载包，避免把后端依赖混入博客主站。

## 阶段验收

运行该阶段规定的命令，保留版本、成功结果与失败结果各一份。代码有改动后重新运行相关检查；历史测试通过不能代替当前源码的验证。遇到问题先读取明确错误信息，定位目录、编译、输入、资源或配置层，不靠删除数据和关闭校验绕过。完成后再进入下一阶段，每页末尾都有相邻课程链接。

[上一阶段：请求与生命周期](../08-请求与生命周期/index.md) · [路线总览](../index.md) · [从本阶段第一课开始](./01-DTO与ValidationPipe.md) · [下一阶段：工程化](../03-工程化/index.md)

