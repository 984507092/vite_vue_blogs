---
title: "NestJS 06-AI Chat与Agent"
description: "按顺序完成6个独立知识点，理解机制、运行实验并验收失败边界。"
track: "NestJS"
stage: "06-AI Chat与Agent"
order: 0
date: 2026-12-04
sources:
  - https://docs.nestjs.com/first-steps.md
---

# NestJS 06-AI Chat与Agent

本阶段每个编号文件是独立知识点，索引不计课程数量。先完成前面的基础、HTTP与工程化，再按下面顺序实践；代码注明独立脚本或项目上下文，不把片段当成可直接运行的完整应用。

## 课程顺序

1. [ModelProvider 与 AI 架构](./01-ModelProvider与AI架构.md)
2. [ChatService 与会话预算](./02-ChatService与会话预算.md)
3. [Controller SSE 与取消](./03-Controller-SSE与取消.md)
4. [认证、DTO 与工具权限](./04-认证DTO与工具权限.md)
5. [AgentService 工具循环](./05-AgentService工具循环.md)
6. [AI 项目验收与部署边界](./06-AI项目验收与部署边界.md)

## 阶段练习与验收

先执行每课提供的最小实验，核对输入、输出与退出状态，再主动触发一个失败。理解为何选择这个机制、它保护什么、不保护什么；不要只记API名称或把可运行示意等同生产系统。

本阶段完整项目下载：[Nest AI Chat与Agent](/learning/nest-ai-chat-agent.zip)。默认离线fake，真实provider需要服务器环境，key不放前端；离线、协议与真实云结果分别报告。

记录当前版本、执行命令、成功与失败证据，清理临时进程和文件。测试通过只覆盖当前样本；真实外部服务未配置时明确未执行，不用假模式或本地签名代替云端验收。需要Redis缓存、队列基础和锁时继续[Redis独立路线](../../redis/index.md)。

[上一阶段：企业架构](../07-企业架构/index.md) · [路线总览](../index.md) · [从本阶段第一课开始](./01-ModelProvider与AI架构.md)

