---
title: AI 从零到知识库应用：40个独立知识点
description: 从AI、LLM、token和Prompt，到向量库、RAG、Wiki、图谱、LangChain与完整项目的深入中文路线。
track: ai
stage: 路线总览
order: 0
date: 2026-12-04
sources:
  - https://developers.google.com/machine-learning/crash-course/llm
  - https://developers.openai.com/api/docs/guides/text
  - https://docs.langchain.com/oss/python/langchain/overview
---

# AI 从零到知识库应用：40个独立知识点

这条路线不把AI、大模型、向量数据库、Wiki和Agent混成一个词，也不要求初学者一开始就安装整套框架。每个概念单独成文，先解释是什么、机制、关系与适用边界，再运行最小实验，最后把知识组成可测试项目。

## 五阶段学习地图

| 阶段 | 课数 | 需要回答的问题 |
| --- | --- | --- |
| [01 AI基础](./01-AI基础/index) | 10 | AI、机器学习、深度学习、LLM、Transformer、训练、token、上下文、采样和幻觉分别是什么 |
| [02 模型与提示](./02-模型与提示/index) | 8 | 怎样写Prompt、组织消息、构造请求、验证结构、处理流式、失败、预算与图像 |
| [03 知识与检索](./03-知识与检索/index) | 14 | 知识库如何解析、切块、向量化、索引、融合、重排、RAG、Wiki、图谱与评估 |
| [04 LangChain](./04-LangChain/index) | 4 | 框架解决什么，模型消息、Runnable、Document和回调如何对应手写实现 |
| [05 项目实战](./05-项目实战/index) | 4 | 怎样交付标准库知识库CLI、HTTP、引用拒答、安全验收与评测记录 |

从[AI是什么](./01-AI基础/01-AI是什么)开始。已有基础也可按概念跳读，但建议至少完成token、上下文、来源边界和评估，这些决定后续系统能否可靠使用。

## 先运行再理解边界

[下载AI学习项目](/learning/ai-learning.zip)，解压进入ai-learning，执行 `py -3 kb.py 'RAG 检索'`。Python3.11+标准库即可完成离线资料检索、引用和HTTP；离线结果明确是原文摘录，不冒充模型生成。

在线部分必须显式启用 `--live`，使用本机 `OPENAI_API_KEY` 与 `AI_MODEL` 或 `OPENAI_MODEL`，模型选择按账户能力与预算，不硬编码昂贵latest。LangChain依赖仅在独立Python环境可选安装，不加入网站依赖。

## 怎样算学会

能解释组件职责及何时不用，能运行并修改实验，能从错误定位到解析、检索、生成或权限层，能用问题集而非一次演示比较方案。项目验收包含未知问题、非法输入、恶意来源、伪造引用和预算失败；十三项离线测试与真实在线质量评估分别记录。

官方资料于2026-12-04核验。接口、模型与框架会变化，课程保存来源与边界，不把旧示例当永久API契约。进一步的工具循环、状态、人工批准与LangGraph见[Agent路线](../agent/index)。
