---
title: GraphRAG 是什么：关系检索与全局主题问答
description: 区分图增强检索与Microsoft GraphRAG方法，理解实体、社区摘要、查询和成本。
track: ai
stage: 03-知识与检索
order: 31
date: 2026-12-04
sources:
  - https://microsoft.github.io/graphrag/
  - https://microsoft.github.io/graphrag/query/overview/
  - https://neo4j.com/docs/getting-started/appendix/graphdb-concepts/
---

# GraphRAG 是什么：关系检索与全局主题问答

<MechanismDiagram id="ai-knowledge-graph-evidence" title="知识图谱：实体、关系和每条边的来源" />

**读图：** 上半图从原资料抽取候选实体和关系，经过身份消歧、类型及来源核验后存成带版本的边；下半图根据问题做受限关系扩展，并回查支持每条边的原始证据。横向箭头表示语义关系或证据连接，而非程序执行先后。权限必须贯穿节点和边；多跳连接只证明存在建模路径，不自动证明因果，也不等同特定 GraphRAG 的完整社区索引方案。

普通 RAG 擅长找到局部相关段落，但用户问“这些研究资料有哪些共同主题与分歧”，单个 top-k 片段可能覆盖不足。图增强检索尝试利用实体关系与聚合结构；Microsoft GraphRAG 则提供一套具体的索引与查询方法。前置是理解 RAG 和知识图谱，本课区分泛称与特定实现。

## 两种常见含义

广义 Graph RAG 可以表示任何结合图关系与生成的系统，例如沿项目依赖找相关文档后回答。Microsoft GraphRAG 的方法围绕从文本抽取实体关系、形成图结构、社区组织与摘要等，再支持不同查询模式。不能把手写三条边就宣称完整复现该系统。

局部问题可能围绕某实体及附近关系检索；全局问题可能利用社区摘要汇总跨文档主题。具体模式、配置和运行命令随版本变化，应以官方文档为准。本课重点是机制与适用范围，不用未经验证的旧 CLI 命令充当可运行工程。

## 离线图扩展检索实验

保存为 `graph_retrieve.py`，运行 `py -3 graph_retrieve.py`：

```python
documents = {"a": "RAG需要证据引用", "b": "向量用于语义检索", "c": "图关系用于依赖分析"}
entity_documents = {"RAG": {"a"}, "检索": {"a", "b"}, "图": {"c"}}
relations = {"RAG": {"检索"}, "检索": {"图"}, "图": set()}

def retrieve(entity, hops=1):
    frontier, visited = {entity}, set()
    for step in range(hops + 1):
        visited.update(frontier)
        frontier = {neighbor for node in frontier for neighbor in relations.get(node, set())} - visited
    identifiers = set().union(*(entity_documents.get(node, set()) for node in visited))
    return [(identifier, documents[identifier]) for identifier in sorted(identifiers)]

print(retrieve("RAG", hops=0))
print(retrieve("RAG", hops=1))
```

预期零跳仅 a，一跳扩展到 a、b。这是人工图上的关系扩展检索，不进行实体抽取、社区检测或语言生成，不能冒充 Microsoft GraphRAG。它帮助观察图怎样提供普通词相似度以外的候选，以及扩展范围如何增加噪声。

## 额外索引成本从哪里来

从大量文本抽取实体、关系和摘要可能需要多次模型调用，成本明显高于简单切块；实体消歧、冲突与增量更新也复杂。社区摘要属于派生内容，可能包含模型误读，必须保留到底层来源的路径。摘要再被摘要时，错误会累积，不应丢掉证据链。

图结构还需要更新与权限管理。删除一份私有文档后，相关边和社区摘要可能仍泄露事实；只删原块不够。跨权限聚合尤其谨慎，不能把私有内容混进公共摘要。生产可用性需要对派生数据建立来源依赖与清理策略。

## 什么时候值得用

资料规模较大、实体关系重要、用户提出全局主题或多跳问题时，图方法可能有价值。只有几篇说明书或大量精确配置查询时，普通 RAG 更简单且可验证。先建立基线，观察具体覆盖不足，再比较 GraphRAG，不能因名词新就默认升级。

评价全局回答不能只看一个引用是否命中。要考察主题覆盖、遗漏、冲突处理、证据支持与成本；局部问题则看实体定位和关系正确。不同查询类型可能需要不同路径，全部问题走同一全局摘要反而失去细节。

## 误区与调试

图里的边不是世界真相，而是某来源与抽取流程的结果；模型生成社区名也不是人工分类。答错时先查实体是否合并错、关系是否过期、摘要是否失真，再查生成。若无法回到底层证据，就难以判断错误来自哪一层。

## 局部与全局的证据粒度

局部回答应能指向实体相关的具体段落，全局回答可能依赖多个社区摘要与底层文档。粒度越高，越要防止摘要抹平少数观点；一个群体的常见主题不代表每篇资料都同意。回答应说明覆盖范围和不同意见，而不是生成虚假一致结论。

当用户追问具体数字时，应回到底层来源，而非从全局摘要继续猜。可以把图摘要作为导航，原文作为核实依据。系统若只保留社区总结，没有来源依赖，就难以纠错和删除，也难满足引用要求。

## 成本与增量更新实验

先在小语料记录抽取调用数、摘要次数、时间和失败比例，再估算扩大成本。新增一篇资料可能影响实体、关系、社区和摘要，不一定只多一条向量。增量策略需验证旧结果是否失效，不能把一次批量索引成功当持续维护完成。

## 先验证问题类型

如果用户常问单一配置，图摘要可能只增加噪声；若常问跨资料主题，局部top-k又可能不足。按真实问题分组比较，而不是只选最能展示图优势的题。保留普通RAG路径作为基线和降级，图方法应有可量测收益才值得维护。

## 练习与验收

准备一个局部配置问题和一个跨文档主题问题，说明普通 RAG 与图扩展各需哪些证据。把实验跳数改成二，观察噪声增加。验收明确区分已实现的人工图实验、尚未运行的完整框架，以及真实成本和质量评估，不能把概念演示算作上线系统。

核验日 2026-12-04：[Microsoft GraphRAG](https://microsoft.github.io/graphrag/)、[查询概览](https://microsoft.github.io/graphrag/query/overview/)、[图概念](https://neo4j.com/docs/getting-started/appendix/graphdb-concepts/)。上一课：[图谱](./30-知识图谱是什么) · 下一课：[评估](./32-检索与生成评估)。
