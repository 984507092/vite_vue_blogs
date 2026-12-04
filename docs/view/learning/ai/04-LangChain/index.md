---
title: LangChain：理解抽象再使用框架
description: 四课拆解框架、模型消息、Runnable组合与Document检索，保留底层对照和业务边界。
track: ai
stage: 04-LangChain
order: 0
date: 2026-12-04
sources:
  - https://docs.langchain.com/oss/python/langchain/overview
---

# LangChain：理解抽象再使用框架

前面已有手写模型与检索基线，本阶段再引入框架。所有基础示例可在无模型密钥环境运行，只安装独立Python依赖；可选在线实验明确配置与费用。

1. [LangChain是什么](./33-LangChain是什么)：抽象、集成、边界与何时不用。
2. [模型与消息](./34-模型消息与适配器)：统一接口与供应商差异。
3. [LCEL与Runnable](./35-LCEL与Runnable组合)：组合、并行、输入输出与错误。
4. [Document与回调](./36-Document检索器与回调)：来源元数据和安全观测。

阶段验收：把已有检索包装成Runnable，保持来源、拒答和权限契约；能解释框架替代了哪些粘合代码，以及仍由应用负责哪些规则。导入成功不是模型质量测试，fake响应也不是在线验收。

不要从旧文章照搬过时记忆类；状态图、检查点、工具循环与人工批准在Agent路线独立学习。固定问答不必强行改为自主智能体。

[上一阶段](../03-知识与检索/index) · [总路线](../index) · [进入项目实战](../05-项目实战/index)。
