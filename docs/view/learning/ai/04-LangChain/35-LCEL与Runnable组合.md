---
title: LCEL 与 Runnable：组合、并行和错误边界
description: 理解管道输入输出契约，使用invoke、batch和并行组合而不隐藏业务状态。
track: ai
stage: 04-LangChain
order: 35
date: 2026-12-04
sources:
  - https://reference.langchain.com/python/langchain_core/runnables/
  - https://docs.langchain.com/oss/python/langchain/overview
---

# LCEL 与 Runnable：组合、并行和错误边界

<MechanismDiagram id="ai-runnable-dataflow" title="Runnable 组合：同一输入分支，再按明确形状汇合" />

**读图：** 本页示例把同一个 question 分别交给保留问题的 identity 分支和检索分支，RunnableParallel 合成包含 question 与 documents 的字典，再由后续格式化器消费。箭头表示实际数据形状，不是任意节点共享一个全局对象；漏掉 question 或把列表直接交给期望文本的提示都可能破坏契约。两个独立分支可并行，但并发预算、失败政策和取消仍需明确，不能把 LCEL 组合当持久状态图。

把检索、提示和模型串起来时，函数越来越多，怎样保持接口清楚？LCEL 常指 LangChain Expression Language，用 Runnable 组合表达执行关系。前置是知道模型、消息与检索返回什么；本课先无密钥运行，避免将链语法与模型效果混在一起。

## 管道的实际含义

`first | second` 表示前一步输出成为后一步输入，接口必须匹配。RunnableLambda 包装普通函数，RunnableParallel 对同一输入运行多个分支并形成字典，其他组件也遵循执行接口。invoke 处理一次输入，batch 处理一组，stream 与异步接口用于不同消费方式。

这些语法不替代数据设计。如果检索输出列表而提示期望字符串，必须明确格式化；若把问题覆盖掉，后续就无法生成。把所有东西塞进一个长表达式，虽然短却难调试。给中间结果命名、单独测试，往往比一行写完更可维护。

## 完整离线组合

安装 `langchain-core>=1,<2`，保存 `lcel_demo.py`，运行 `python lcel_demo.py`：

```python
from langchain_core.runnables import RunnableLambda, RunnableParallel

notes = ["RAG先检索再生成", "token是模型处理单位"]
def retrieve(question):
    return [text for text in notes if question.lower() in text.lower()]
def identity(value):
    return value
def format_result(value):
    return {"question": value["question"], "count": len(value["documents"]),
            "evidence": "\n".join(value["documents"])}

prepare = RunnableParallel(question=RunnableLambda(identity),
                           documents=RunnableLambda(retrieve))
chain = prepare | RunnableLambda(format_result)
print(chain.invoke("RAG"))
print(chain.batch(["token", "unknown"]))
```

预期 RAG 有一条证据，unknown 为零。这里没有语言模型，retriever 也只是子串匹配；重点是分支保留 question 与 documents 后再合并。真实项目可替换 retrieve，保持同一输出契约。

## 并行不是无限并发

并行能减少独立步骤等待，但共享服务仍有速率和连接限制。batch 的并发配置需要核对，不能把一千问题一次提交就认为框架自动控制所有成本。依赖前一步结果的操作必须顺序，资料权限过滤也不能和未过滤检索随意并行。

异步适合等待网络等 I/O，不自动加速 CPU 重计算。取消任务时，底层调用是否被取消要确认；多个分支部分成功时如何返回也应定义。若一个分支失败而另一个已收费，重跑整个链可能重复消耗，应记录阶段结果与幂等策略。

## 错误边界怎样保留

参数验证放在入口，来源验证放在检索后，输出验证放在模型后；不要用最外层 `except Exception` 返回空答案掩盖所有问题。可以增加降级，但必须标记模式，例如语义服务失败后只用关键词。默认空列表可能是正常无命中，也可能是错误，状态应区分。

重试包装同样需要预算。给每个节点自动重试，再外层重试，可能倍增请求。清楚哪些错误可重试、哪个层负责、总时限如何共享。Runnable 组合提供机制，不替你决定业务策略。

## 可测试性与版本

用纯函数构建核心逻辑，让检索和格式化可以无网络测试；模型节点可用 fake 返回固定值验证协议，但报告要注明不是在线质量测试。保存输入输出样例与集成版本，升级框架后跑回归，尤其检查流式、并发和元数据。

旧文档路径可能重定向到新概览，不能把能打开页面当 API 已核验。当前 Runnable 官方参考提供类与方法契约；课程示例只使用实际需要的基础接口。不要为了展示框架把状态恢复、审批和复杂循环硬塞进 LCEL，必要时使用 LangGraph。

## 数据形状的静态说明

为每步写出输入输出示例，比仅给函数名更有用。检索返回文档列表，格式化返回含question与context的对象，提示返回消息，模型返回消息对象，解析返回业务答案。任何一步丢掉来源或原问题，都应在单元测试发现，而不是等用户看到引用空白。

链表达式可以拆成变量逐步invoke，调试清楚后再组合。不要为了看起来简洁让一个lambda承担解析、检索、网络和校验全部职责；那只是把难维护函数藏进框架。可读性应以未来维护者理解错误路径为标准。

## 流式链中的中间值

不是每个节点都能逐段流式处理。如果前面必须等完整检索或JSON解析，后面首字仍要等待；一个组件缓冲全部输入也会改变整体体验。测试真实事件顺序和取消传播，不因链有stream方法就声称全链路实时。

## 复杂状态不要强行压成一条链

需要等待批准、恢复任务、循环工具和合并并行状态时，状态图可能比长链更清楚。LCEL适合表达数据流，但业务状态和权限仍要显式管理。选择工具基于控制需求，不是为了把所有功能都写成同一种语法；能在图与普通函数之间保留清晰边界，更有利于测试。

## 练习与验收

为实验加入空问题校验、检索失败与无命中两种状态；写测试确认 question 始终保留。再将两个独立统计分支并行，说明为何可并行。验收能画出每步输入输出及失败传播，不能只会解释竖线等于“链起来”。

核验日 2026-12-04：[Runnable 参考](https://reference.langchain.com/python/langchain_core/runnables/)、[LangChain 概览](https://docs.langchain.com/oss/python/langchain/overview)。上一课：[模型消息](./34-模型消息与适配器) · 下一课：[Document与观测](./36-Document检索器与回调)。
