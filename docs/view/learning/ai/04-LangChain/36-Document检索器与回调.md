---
title: Document、检索器与回调观测
description: 保留正文元数据和权限，在框架检索链中记录来源、阶段和耗时而不泄露敏感内容。
track: ai
stage: 04-LangChain
order: 36
date: 2026-12-04
sources:
  - https://docs.langchain.com/oss/python/langchain/retrieval
  - https://reference.langchain.com/python/langchain_core/documents/
  - https://reference.langchain.com/python/langchain_core/callbacks/
---

# Document、检索器与回调观测

<MechanismDiagram id="ops-observability-correlation" title="日志、指标和 Trace：关联故障而不混用身份" />

**读图：** 一个请求的受控上下文沿应用、缓存、数据库或工具调用传播，产生带父子关系的 span；日志用 requestId 或 traceId 关联具体事件，指标聚合路由、状态和延迟。右列排查从用户症状和聚合变化缩小到某条 Trace，再读必要日志。箭头表示关联与观测，不表示每个 span 时间相加就是请求总时长，也不能把采样不到解释为故障未发生。

<MechanismDiagram id="ai-rag" title="RAG 的索引与问答两条链" />

**读图：** 左列准备索引：解析资料、切块并记录来源和权限，再选择关键词、向量等检索表示。右列在线回答先验证主体权限和问题，再召回或重排候选证据，按预算装入上下文，生成后校验引用和不足证据时的拒答。跨列虚线表示问答读取已发布索引；权限不能靠模型自行判断，引用 ID 合法也不代表语义上真正支持答案。

框架里的 Document 与普通字典有什么不同？retriever 是不是自动安全的搜索？callback 会不会把私密文档全传出去？本课把资料契约与观测放到实际链路中，前置是会 Runnable 组合。目标是接入框架后仍保留原系统的引用与权限边界。

## Document 的职责

Document 通常包含 page_content 与 metadata，可选稳定 id。正文是待检索内容，元数据保存来源、页码、版本、用户范围等。它不是数据库事务，也不会自动检查字段；把 owner 写进 metadata 只是保存信息，真正查询还必须使用可信身份过滤。

retriever 接收查询返回相关 Document 列表，内部可以是向量、关键词或其他策略。它不是向量库的同义词，也不保证结果可回答问题。生成前仍需去重、预算、来源校验和无答案处理。把分数与元数据保留，调试时才知道为何选中。

## 无密钥元数据实验

安装前课依赖，保存 `documents_demo.py`，运行 `python documents_demo.py`：

```python
from langchain_core.documents import Document
from langchain_core.runnables import RunnableLambda
import time

documents = [
    Document(page_content="RAG需要引用", metadata={"source_id": "a#1", "owner": "alice"}),
    Document(page_content="RAG私有研究", metadata={"source_id": "b#1", "owner": "bob"}),
]
events = []
def retrieve(request):
    started = time.monotonic()
    result = [doc for doc in documents
              if doc.metadata["owner"] == request["owner"]
              and request["query"] in doc.page_content]
    events.append({"stage": "retrieve", "count": len(result),
                   "ms": round((time.monotonic() - started) * 1000, 3)})
    return result

hits = RunnableLambda(retrieve).invoke({"query": "RAG", "owner": "alice"})
print([doc.metadata["source_id"] for doc in hits])
print(events)
```

预期只返回 a#1，日志不含正文。owner 在教学中直接给定，真实服务来自认证，不可相信外部请求自报。这里用显式事件列表演示观测，不假称已经接入云 tracing。

## 回调与追踪

框架 callback 可观察链、模型和工具事件，帮助关联父子调用、耗时与错误；外部平台还可能提供图形 trace。接入前核对默认采集内容、目标服务和保留政策，不能因为“调试方便”上传所有文档、用户问题和密钥。

记录阶段、请求 id、来源 id、数量、长度、usage、版本和错误类型通常足够排查。需要正文时明确授权并限期保存。不要把模型隐藏思维当观测目标，真实执行动作与最终依据更重要。callback 成功触发也不代表任务质量通过。

## 与项目接口对齐

现有标准库项目返回来源字典，可在边界转 Document；生成结果仍保持 answer、citations、sources、refused 契约。不要为了框架把前端改成依赖某个内部消息对象。业务模型和框架对象分离，升级或替换更容易。

索引阶段保存原文版本，查询阶段带权限过滤，回答阶段只允许当前 id。任何一个 adapter 丢掉 source_id，都可能让引用链断裂。应专门测试从读文件到前端来源链接的元数据完整性，而不只测文本非空。

## 失败与资源

retriever 超时应区分服务失败和无命中；批量读取时限制总文档与字符，别让 metadata 之外夹带巨大二进制。回调本身也可能失败或慢，是否影响主任务需明确。重要审计不能被静默吞掉，普通统计则可根据风险降级。

## 观测与权限同样需要契约

追踪平台常支持远程存储，但资料是否允许离开本机由用户与组织政策决定。开发环境默认开全量采集后忘记关闭，可能比模型回答泄漏更隐蔽。把采集开关、字段白名单和保留期限写进配置，测试敏感字段不会出现，而不是靠开发者记忆。

来源元数据也可能敏感，例如内部路径和客户名称。用户界面可显示友好标题，内部id用于关联，绝对本机路径不必直接返回。权限校验失败日志保存必要标识，不应把无权原文一起记录，避免调试通道成为旁路。

## 检索器替换的最小实验

保留同一问题与文档集合，分别调用标准库BM25和框架适配器，核对来源id、排序和权限过滤。若新组件默认只返回正文而丢分数，显式补上需要字段；若默认top-k不同，也记录差异。迁移通过的标准是业务契约不变，而不是import成功。

观测事件应能关联同一请求的父子阶段，但不要靠拼接用户原文作为id。使用随机或服务生成标识，来源和权限字段单独保存。这样性能统计与数据安全能同时成立，也便于按版本比较回归。

## 回调不能偷偷改变结果

观测通常记录执行，不应修改来源、权限或答案。若日志处理器有副作用，明确其失败策略和执行顺序，避免统计平台故障导致用户资料被重复发送。关键审计与可选性能指标分级，既保证必要记录，也不让无关观测拖垮主流程。

## 练习与验收

在实验中删除 source_id，要求回答构建失败；模拟 callback 抛错，说明应该如何处理。把标准库检索结果包装成 Document，再转回来源字典，核对 id、版本和正文不丢失。验收提供脱敏 trace，能定位一次漏召回或非法引用，而不是只展示一张链路图。

核验日 2026-12-04：[检索](https://docs.langchain.com/oss/python/langchain/retrieval)、[Document参考](https://reference.langchain.com/python/langchain_core/documents/)、[callback参考](https://reference.langchain.com/python/langchain_core/callbacks/)。上一课：[LCEL](./35-LCEL与Runnable组合) · 下一课：[CLI项目](../05-项目实战/37-知识库CLI完整项目)。
