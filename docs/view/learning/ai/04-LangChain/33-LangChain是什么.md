---
title: LangChain 是什么：抽象、集成与工程边界
description: 解释LangChain解决的重复工作，区分模型、Runnable、Agent与LangGraph，并建立无密钥实验。
track: ai
stage: 04-LangChain
order: 33
date: 2026-12-04
sources:
  - https://docs.langchain.com/oss/python/langchain/overview
  - https://reference.langchain.com/python/langchain_core/runnables/
  - https://docs.langchain.com/oss/python/langgraph/overview
---

# LangChain 是什么：抽象、集成与工程边界

前面已经能用几十行 Python 请求模型和检索资料，为什么还要学习 LangChain？它不是另一个大模型，也不会自动修复事实错误，而是一组帮助构建模型应用的抽象、集成与编排工具。前置是会手写模型请求与 RAG，目标是知道框架替你管理什么，以及什么时候直接代码更合适。

## 它解决哪些重复工作

真实应用可能需要切换模型供应商、统一消息、组织提示模板、接入检索器、组合多步调用、处理异步与流式并记录事件。每个项目从零实现容易重复和不一致。LangChain 提供约定与适配器，让这些组件用相对统一接口连接。收益在于可组合和生态，不是“安装后模型更聪明”。

统一接口也不表示所有模型能力完全相同。工具调用、结构化输出、图像与采样参数仍受提供商支持；框架可以封装差异，却不能把不存在的能力变出来。调试时仍需理解底层请求，否则看到抽象层异常就不知道是网络、模型还是组件错误。

## 主要名词关系

模型对象包装供应商调用；消息表示输入输出角色和内容；Prompt 模板根据变量生成输入；Document 保存正文与元数据；retriever 接收查询并返回文档；Runnable 是可组合执行单元，常见 invoke、batch、stream 及异步接口。它们不是全部都必须使用，而是按任务选择。

当前官方高层 agent 主线使用 `create_agent`，提供模型、工具、提示和中间件组成的运行外壳。LangGraph 更偏状态图、节点、边、检查点和持久执行。普通固定 RAG 可以不使用 Agent；一个 Runnable 链也不必是图或自主工具循环。把几个术语混为“LangChain 自动代理”，会掩盖执行路径。

## 先运行无模型实验

在独立虚拟环境执行 `python -m pip install 'langchain-core>=1,<2'`，保存 `chain_intro.py`，运行 `python chain_intro.py`：

```python
from langchain_core.runnables import RunnableLambda

def normalize(question):
    question = question.strip()
    if not question:
        raise ValueError("问题不能为空")
    return {"question": question, "source": "local"}

def report(value):
    return f"准备检索：{value['question']}，来源={value['source']}"

chain = RunnableLambda(normalize) | RunnableLambda(report)
print(chain.invoke("  RAG是什么  "))
print(chain.batch(["token", "知识库"]))
```

预期第一条规范化空白并输出准备检索，batch 返回两项列表。没有密钥、没有模型、没有联网检索，只有组件组合。它把“框架能执行链”与“模型真实回答”分开，避免安装成功就误认为产品功能完成。

`|` 表达前一步输出成为下一步输入，输入输出形状必须匹配；它不是 shell 管道，也不在 Python 里执行用户表达式。普通函数同样能实现，框架增加一致执行接口。只有当这些接口帮助维护、测试和观测时，额外依赖才有价值。

## 包结构与依赖管理

核心抽象、模型集成和社区组件通常分包，安装一个主包未必包含所有供应商。OpenAI 适配使用对应集成包，其他工具也有各自依赖。不要从旧博客复制一串已经迁移的 import；以当前官方页面和实际安装版本为准，记录锁定结果并跑示例。

本路线不把 Python 框架依赖塞进文档网站的 package.json。下载项目的可选 requirements 与标准库主线分离，没装框架仍能运行知识库 CLI。版本主范围只是兼容起点，交付时还需保存实际版本与测试日期，不能声称未来所有小版本都已验证。

## 引入框架后的责任

文档权限、来源引用、输入上限、预算、重试幂等和人工批准仍是业务责任。retriever 返回 Document 不表示用户有权访问；模型输出 schema 合规不表示事实支持；callback 记录成功不表示任务通过。框架的默认配置也需要核对，尤其内外层重试可能叠加。

复杂链可能让错误难追。给每个阶段定义稳定契约，单独测试检索与生成，保留最小可运行输入。需要定位时可以暂时回到底层 SDK 比较，判断错误来自封装还是提供商。不要用更多抽象掩盖尚未理解的问题。

## 什么时候不使用

一个固定 HTTP 请求加一段规则，直接标准库或 SDK 通常更清楚。团队不需要多供应商、复杂链或生态组件时，引入大型依赖增加升级和排查成本。反过来，已有统一模型平台、工具集与观测要求，框架可以减少大量粘合代码。选择基于维护需求，而不是简历上多一个名字。

也不应在应用尚未可测时同时换框架、模型、索引和提示。先保存旧实现与问题集，只替换一个层，再比较行为、安全和成本。框架迁移应是可验证工程改动，不是重写后凭感觉宣布升级。

## 实际项目迁移顺序

先把现有 `answer_question()` 包成 Runnable，保持返回 answer、citations、sources；再替换模型适配器；需要时把命中转 Document；最后添加日志或并行。每一步运行同一批问题，确保旧 URL、来源和拒答契约不变。Agent 与状态恢复留到相应路线，不为了使用框架强行把固定流程改自主循环。

## 学框架时保留底层对照

每学一个抽象，都对应到前面手写实现：模型包装对应HTTPS调用，Prompt对应请求构建器，retriever对应search_chunks，Document对应来源字典，Runnable对应函数组合。能这样对照，框架报错时才知道去哪层查，而不是把所有问题都归于版本玄学。

框架生态更新快，示例要以实际安装版本验证。旧类和旧import在搜索结果中仍可能很多，页面重定向也不表示内容相同。记录官方来源与核验日期，遇到不匹配先查当前参考，再决定升级或固定版本。可复现比追最新更重要。

## 学习顺序的理由

先手写再用框架，不是要求拒绝生态，而是建立可比较的基线。你知道一次请求、一次检索和一次校验的真实边界，才能判断框架是否简化了它，或是否引入隐含重试和数据采集。把这份对照保存下来，未来升级和换供应商时会比只记住类名更有用。

## 框架选择的可退出性

业务函数不要直接返回框架内部对象给所有消费者，可以在边界转成稳定字典或数据模型。这样未来换框架，资料、权限和前端不必全部重写。可退出并非不信任生态，而是让技术选择保持可维护；依赖升级和弃用也能用适配层消化。

## 与Agent课程的衔接

固定链按预定步骤执行，Agent让模型选择下一步，LangGraph显式管理状态与路由。三者可以组合但不必同时启用。先让检索问答契约稳定，再增加工具循环、批准和恢复；每次扩展都重新评估权限与预算，而不是把高层工厂函数当自动完成工程保障。

框架用得合适时减少重复，用得过早时可能隐藏尚未理解的问题；判断标准始终是可读、可测和可维护。

## 练习与验收

将标准库检索函数包装为 Runnable，比较直接调用与 invoke 返回值；传空输入验证错误仍明确。写出框架带来的三项具体收益和两项新增成本。验收能解释 LangChain、LangGraph、模型供应商、向量库各做什么，并证明无密钥实验没有调用模型。只有理解这些边界，后面的消息和 LCEL 才不是机械抄代码。

核验日 2026-12-04：[LangChain 概览](https://docs.langchain.com/oss/python/langchain/overview)、[Runnable 参考](https://reference.langchain.com/python/langchain_core/runnables/)、[LangGraph](https://docs.langchain.com/oss/python/langgraph/overview)。上一课：[评估](../03-知识与检索/32-检索与生成评估) · 下一课：[模型与消息](./34-模型消息与适配器)。
