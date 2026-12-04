---
title: Agent 从原理到执行系统
description: 按独立知识点深入学习 Tools、Skills、MCP、上下文、规划、记忆、安全与 Multi-Agent。
track: agent
stage: 路线总览
order: 0
date: 2026-12-04
sources:
  - https://www.anthropic.com/engineering/building-effective-agents
  - https://agentskills.io/specification
  - https://modelcontextprotocol.io/docs/learn/architecture
  - https://docs.langchain.com/oss/python/langgraph/overview
---

# Agent 从原理到执行系统

这条路线把每个核心知识点拆成独立课程。先学模型、工具与宿主之间的责任，再学执行、规划、记忆、安全与协作，最后完成可测试的资料研究助手。每课包含机制、取舍、完整可运行实验、输入输出和失败验收，代码之外也解释为什么这样设计。

## 六阶段路线

| 阶段 | 重点 | 课程入口 |
| --- | --- | --- |
| 01 Agent 基础 | Agent、Workflow、环境反馈、Tools、Skills、MCP、Prompt、Context、两种循环 | [开始学习](./01-Agent基础/index.md) |
| 02 执行系统 | Harness、环境、状态机、任务分解、计划、动态规划、预算、异常、路由、推理优化与 LangGraph | [阶段目录](./02-执行系统/index.md) |
| 03 记忆与知识 | 短期与长期记忆、记忆检索、Wiki、知识库、向量和知识图谱 | [阶段目录](./03-记忆与知识/index.md) |
| 04 工具与安全 | 沙箱、代码执行、GUI、提示注入、批准与幂等 | [阶段目录](./04-工具与安全/index.md) |
| 05 Multi-Agent | 协作角色、委派协议、共享状态、并发调度和评估 | [阶段目录](./05-Multi-Agent/index.md) |
| 06 完整项目 | 手写循环、研究助手、测试观测、部署恢复与交付 | [阶段目录](./06-完整项目/index.md) |

## 怎么跟学

使用 Python 3.11+，先运行每课独立的标准库脚本，不需要模型密钥。仓库配套目录是 examples/agent-lab/；完整实验列在每课正文，可以保存后直接执行。LangGraph 三课还提供真实框架对照，依赖安装与适用范围单独说明。

课中的确定性策略用于验证控制机制，不能当作真实模型能力验收。真正接入模型时，仍保留工具白名单、参数校验、预算、权限和证据检查；模型名称通过配置指定，不硬编码 latest。

资料和协议核对日期为 2026-12-04，实际使用前核对对应版本。学习进度以正文实验与真实输出为准，不把路线列表当作已经执行的测试结果。


## 实验与验收记录

本路线共 51 个独立知识点，六个阶段；每课代码之外至少 1500 个中文汉字。标准库课例离线运行，完整项目位于仓库 examples/agent-lab/，源码与测试说明见该目录 README。

2026-12-04 实际检查：核心八项测试通过，脚本收集器逐一运行 51 个课例通过，真实 LangGraph 1.2.25 六项测试通过。没有发起真实模型请求或操作浏览器，模拟环境与生产能力边界在每课说明。
