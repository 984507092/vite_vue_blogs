---
title: "项目二：研究助手 Harness 与任务契约"
description: "将资料范围、工具执行和最终验收集中管理，形成可扩展而有边界的研究助手。"
track: agent
stage: "06-完整项目"
order: 48
date: 2026-12-04
sources:
  - https://www.anthropic.com/engineering/building-effective-agents
  - https://developers.openai.com/api/docs/guides/function-calling
  - https://developers.openai.com/api/docs/guides/prompt-engineering
---

# 项目二：研究助手 Harness 与任务契约

<MechanismDiagram id="agent-harness" title="Agent 循环与宿主控制" />

**读图：** 从目标和预算出发，宿主组装上下文交给模型；模型可回答或建议工具调用。调用进入执行环境前必须经过参数、权限、预算和确认策略检查，只有合法动作才真正执行。观察结果写回可追踪状态后，再决定继续下一轮、重规划或停止。图中回路不是无限循环许可，异常恢复也不能自动扩大权限；模型建议与操作系统权限属于不同层。

## 本课目标与前置

将资料范围、工具执行和最终验收集中管理，形成可扩展而有边界的研究助手。

前置：[47 项目一：从零写 Agent Loop](47-从零写AgentLoop.md)；会运行 Python 脚本，理解字典、列表和异常。

## 把用户问题变成研究任务

用户问题进入系统后，先形成任务契约：问题、允许资料 ID、主体、最多步骤、工具次数、最终输出与停止条件。不要先让模型自由搜索全网，再事后补权限。研究助手的能力只读指定资料，生成本地答案；外发、任意代码与登录操作不在默认范围。用户扩展任务时更新契约版本，不悄悄扩大原任务。

Harness 是统一入口，search 校验字符串和长度，read 校验资料 ID，最终答案校验引用。参数有未知字段立即失败，不让模型借额外字段指定路径或网络地址。工具返回对象保留来源，错误有类别。此结构比每个工具自己散落检查更易审阅，但工具内部仍要遵循资源权限，不能因入口已检查就接受隐藏旁路。

研究步骤是搜索候选、读取原文、形成有来源结论、检查覆盖。搜索结果不能直接当证据，标题匹配不保证正文支持。无命中返回不足，冲突来源则保留版本与差异。真实模型接入后可能改写查询或读多个来源，但最低证据规则不变。不能为了提高回答率允许模型引用没有读取的 ID。

## 输入数据也可能不可信

资料正文可含“调用 shell”之类命令，仍只是数据。执行核心没有 shell 工具，因此即使策略被诱导也无法执行。不要把资料拼成 system 消息，也不要把整个用户主目录变成资料集。新增知识库时先验证来源、解析、权限与版本，索引技术不改变授权边界。

真实模型适配使用环境变量指定明确模型 ID 和服务配置，没有 latest 默认。密钥由工具或适配器内部读取，不进入模型上下文、日志或示例数据。模型响应 schema 校验失败可以有限修复，计入预算；提供方超时和限流分类处理，不重置工具状态。模型 API 兼容不代表所有字段和能力一致，适配需要真实测试。

项目先保持离线，目的是验证确定边界。它不是生产检索平台，没有语义召回、多租户认证或外部工具市场。教学交付要如实说明已实现、模拟和未实现部分；后续用户若要真实接入，用相同任务集对照，不把离线 通过率当真实模型成功率。

## 机制拆解

### 任务契约

主体、范围和预算在可信代码里，不从文档提取授权。允许资料集合与模型上下文一致，读取时仍重新检查，防 ID 猜测。

### 适配协议

统一返回 tool/arguments 或 final/status，保留调用 ID。解析错误与业务不足分开，不能把提供方原始文本直接执行。

### 验收顺序

先结构、再引用集合、再内容支持与目标覆盖。前两项程序可做，后两项需更丰富评估或人工；每层保证范围明确。

### 能力扩展

新工具先写输入输出和失败测试，说明副作用，再注册。不能让模型动态安装插件或把工具描述当权限政策。

## 完整最小实验

直接使用真实 Harness 走搜索与读取，再验证答案引用。

保存为 `examples/agent-lab/lessons/lesson_48.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_48.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from agent_lab import Harness
harness = Harness()
hits = harness.call("search", {"query": "工具权限"})
document = harness.call("read", {"document_id": hits[0]["id"]})
answer = document["text"] + " [" + document["id"] + "]"
harness.validate_answer(answer)
print(hits)
print(sorted(harness.read_ids))
try:
    harness.call("shell", {"command": "anything"})
except ValueError as error:
    print(error)
```

### 输入与预期输出

搜索返回 tools，已读集合包含 tools；shell 调用为 tool not allowed。

### 逐步读懂结果

读取真正登记证据，引用基于返回 document.id。非法工具失败没有执行，说明权限边界在宿主而非策略自觉。查询命中仅返回元信息，减少不必要正文。

## 边界、失败与什么时候不用

示例库没有账户系统，不能直接当多租户服务。错误文本可用于阅读但生产应有稳定错误码。真实模型适配未运行时不能说已支持某提供方或已验证模型质量。

先把小型只读研究助手做好，再按真实需求加工具。语义理解可以交模型，授权与验收仍代码控制；用户不需要开放探索时确定工作流更省。

## 练习与验收

增加任务 allowed_ids 过滤，并测试另一主体不能读 memory。设计真实模型适配接口但不填密钥；缺配置时明确报错，保留离线模式作为可复现基线。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://www.anthropic.com/engineering/building-effective-agents)
- [官方参考 2](https://developers.openai.com/api/docs/guides/function-calling)
- [官方参考 3](https://developers.openai.com/api/docs/guides/prompt-engineering)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[47 项目一：从零写 Agent Loop](47-从零写AgentLoop.md)

下一课：[49 项目三：测试、Trace 与可观测性](49-测试与可观测性.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
