---
title: 混合检索与 RRF：融合不同证据通道
description: 结合关键词和向量召回，处理分数尺度、重复、候选预算和过滤一致性。
track: ai
stage: 03-知识与检索
order: 26
date: 2026-12-04
sources:
  - https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion
  - https://qdrant.tech/documentation/concepts/hybrid-queries/
---

# 混合检索与 RRF：融合不同证据通道

<MechanismDiagram id="ai-hybrid-rrf" title="混合检索与 RRF：按各通道名次融合候选" />

**读图：** 同一个授权查询分别走 BM25 词法通道和语义向量通道，各自形成排名。汇合点用稳定文档或块 ID 去重，再累计 1/(k+rank) 等约定分值，选出融合候选。箭头表示候选集合合并，不是把原始 BM25 分数直接加到余弦相似度。候选没有召回时融合无法创造证据；各通道必须遵守相同主体范围和来源版本。

关键词能找到精确报错码，向量能找到同义表达。想兼顾两者，不能只把分数加起来就结束。混合检索是多通道召回与融合的一类设计，前置是理解 BM25、embedding 和 top-k。本课解释为何需要融合、如何用 RRF，以及什么时候不值得增加复杂度。

## 多通道分别解决什么

关键词通道对精确词敏感，语义通道对改写有机会更好；也可有标题、标签、图关系等通道。每一路都需要相同权限范围和来源版本，不能语义通道过滤用户却让关键词通道跨租户。融合阶段只合并允许的候选，不能把权限留到最后。

不同分数尺度不可直接比较。BM25 可能是正实数累加，余弦常在另一范围，数据库还可能返回距离。简单加分会让某通道数值规模支配排序。可以做校准或学习排序，也可先用基于排名的 RRF，减少尺度依赖。

## RRF 的计算直觉

RRF 为候选在每个列表的位置加一个倒数贡献，排得越前贡献越大，多个通道共同支持的候选得到叠加。常数控制位置差异影响，通道权重可表达偏好；这些参数仍要评估，不应把某个经验值当永恒标准。

保存为 `rrf_demo.py`，执行 `py -3 rrf_demo.py`：

```python
def rrf(rankings, constant=60):
    scores = {}
    for ranking in rankings:
        unique = list(dict.fromkeys(ranking))
        for position, identifier in enumerate(unique, 1):
            scores[identifier] = scores.get(identifier, 0) + 1 / (constant + position)
    return sorted(scores.items(), key=lambda item: (-item[1], item[0]))

keyword = ["error-code", "shared", "setup"]
semantic = ["shared", "meaning", "error-code"]
for identifier, score in rrf([keyword, semantic]):
    print(identifier, round(score, 5))
```

预期 shared 与 error-code 领先，因为两路都有支持；同一列表重复 id 不重复计分。这里两份排名是模拟输入，不是实际 embedding 检索，不能把演示算法运行叫作完整混合服务。

## 候选预算与去重

每路取多少候选影响召回和开销。若各取一条，可能遗漏互补结果；取几百条则增加重排与上下文成本。候选融合后应按稳定 id 去重，重叠块还可按来源范围合并，避免同一原文占满最终 top-k。

融合排名靠前不代表证据足够。一个文档可能两路都因常见词而误召回，尤其问题模糊。后面可加入 reranker 和支持度判断；若首阶段完全漏掉真正资料，融合不能凭空找回。先测每路独有贡献，再决定是否保留。

## 失败与降级

语义服务超时，是否只用关键词？可以，但需明确模式与质量边界，不能假装两路都成功。每路记录耗时、候选数量和错误，合并前保留来源通道，便于分析。若外部 embedding 成本高，缓存查询向量也需考虑隐私和模型版本。

小语料或精确术语任务可能单通道已经足够。增加混合带来第二套索引、同步和监控；收益若只在演示题出现，不值得贸然上线。用固定问题集比较关键词、语义和融合，尤其看无答案误命中和权限一致性。

## 融合前后的证据记录

保存每条候选来自哪些通道、各自排名、融合得分和最终是否入上下文。用户问为什么返回某篇时，可以解释是精确编号命中还是同义召回。只保留最终分数会让错误归因困难，也无法判断第二通道是否真正贡献。

加权融合不是随便给偏好。若业务大量精确配置题，可在标注集里比较关键词权重；若语义问题更多，也要看无答案误命中。参数应来自任务分布，不是从别人的截图照搬。多个通道共享错误资料时，重复支持也不等于事实更可信。

## 查询路由与降级测试

某些问题可以先按类型选择通道，减少无用调用；但路由分类本身会错，需要兜底与评估。模拟向量超时、关键词空结果、一个通道返回非法来源三类情况，确认系统仍守权限并明确模式。可用性降级不能悄悄改变事实标准。

## 排名融合不替代可信度

两路都召回一份错误资料，只能说明它在不同表示下都相近，不能增加其事实权威。来源质量、版本和权限应独立判断。融合结果中保留通道信息有助解释，但最后仍要回原文核查，不能用“多算法一致”替代证据支持。

## 练习与验收

设计三种问题：只靠关键词能找到、只靠语义能找到、两者都错。记录融合是否改善，而不是只算平均排名。再模拟一路失败，验证降级状态。验收报告要有真实两路结果、去重和过滤证据；没有第二通道时只能说实现了 RRF 算法练习。

核验日 2026-12-04：[Elastic RRF](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion)、[Qdrant hybrid](https://qdrant.tech/documentation/concepts/hybrid-queries/)。上一课：[BM25](./25-BM25与关键词检索) · 下一课：[rerank](./27-rerank是什么)。
