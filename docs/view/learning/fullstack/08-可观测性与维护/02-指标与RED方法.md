---
title: 指标与 RED 方法
description: 通过请求速率、错误率和耗时分布发现服务问题，并控制指标标签基数。
track: fullstack
stage: 08-可观测性与维护
order: 2
date: 2026-12-07
sources:
  - https://prometheus.io/docs/practices/instrumentation/
  - https://prometheus.io/docs/practices/naming/
  - https://prometheus.io/docs/practices/histograms/
---

# 指标与 RED 方法

<MechanismDiagram id="fullstack-red-metric-windows" title="RED：从有界观测计算速率、错误率与尾延迟" />

**读图：** 一次请求分别增加计数器并观察耗时分布。左列先对各实例计数序列计算窗口速率再聚合，以约定错误结果的速率除以总速率；右列聚合相同桶边界后估计分位数，不能平均实例 p95。无流量、缺采集或样本过少时应保留不确定状态，不能自动标为健康。所有查询要使用一致单位、窗口与有限标签，再将用户症状同资源饱和度关联，指标本身并不保存完整请求。

<MechanismDiagram id="ops-observability-correlation" title="日志、指标和 Trace：关联故障而不混用身份" />

**读图：** 一个请求的受控上下文沿应用、缓存、数据库或工具调用传播，产生带父子关系的 span；日志用 requestId 或 traceId 关联具体事件，指标聚合路由、状态和延迟。右列排查从用户症状和聚合变化缩小到某条 Trace，再读必要日志。箭头表示关联与观测，不表示每个 span 时间相加就是请求总时长，也不能把采样不到解释为故障未发生。

本课目标是为 WorkspaceHub 建立能反映用户请求体验的仪表盘。前置是理解 HTTP 状态、日志与时间窗口。指标是按时间连续采样的数值，适合快速判断故障范围；它不保存每次请求的全部细节，因此需要日志和追踪补充。

## 先知道数值的类型

Counter 只增长，重启时可能归零，适合请求总数；Gauge 可上可下，适合队列长度与当前连接数；Histogram 用桶累计观察值，适合耗时分布。应先定义单位和统计边界，例如“请求耗时从接收入站请求到完成响应，单位秒”，否则不同服务的数字无法比较。

RED 分别指 Rate、Errors、Duration。对 API 来说，可以记录 `http_requests_total` 和 `http_request_duration_seconds`，标签包含服务、标准化路由、方法和受控结果。不要把完整 URL、用户 ID、任务 ID 或请求 ID放进标签：每种标签组合都会形成新的时间序列，高基数会迅速增加内存、存储和查询成本。

## 从计数器获得速率

假设沙盒使用经典直方图，并已采集对应指标，以下 PromQL 展示计算方式，不代表当前项目已经接入 Prometheus。

```text
sum(rate(http_requests_total{service="workspacehub-api"}[5m]))
```

预期返回最近五分钟估计的每秒请求数，而不是累计总数。`rate` 能处理计数器重置，通常先对每条序列计算速率再求和。直接把所有实例累计值相加后作差，会在实例重启和扩缩容时产生误导。

```text
sum(rate(http_requests_total{service="workspacehub-api",status=~"5.."}[5m]))
/
sum(rate(http_requests_total{service="workspacehub-api"}[5m]))
```

这是明确以 HTTP 5xx 定义的错误率。对于“HTTP 200 但作业结果失败”的场景，应另外定义业务失败指标，不能混在没有说明的分子里。没有流量时分母为零，查询可能得到空值或非数，应在仪表盘与告警策略中明确显示为“无样本”，不要当成绝对健康。

## 用分布理解慢请求

平均耗时容易掩盖尾部延迟。十个很快的请求与一个极慢请求，可能仍得到看似正常的平均值。经典直方图可聚合桶后估计分位数：

```text
histogram_quantile(0.95,
  sum by (le) (
    rate(http_request_duration_seconds_bucket{
      service="workspacehub-api",route="/api/tasks"
    }[5m])
  )
)
```

该结果是桶边界下的估计值，精度受桶设计和样本量影响。不能把每个实例的 p95 再求平均，得到所谓全局 p95。桶应围绕实际目标设置，例如 0.1、0.3、1 秒；过少会失真，过多会增加序列成本。原生直方图有不同查询与存储特征，采用前要确认采集链与版本支持。

## 资源指标是解释线索

CPU、内存、事件循环延迟、数据库连接池等待和队列积压可以解释 RED 异常，但“CPU 高”不必然表示用户失败。相反，外部依赖超时可能让 CPU 很低而用户一直等待。观察服务症状后再关联资源，更容易形成可验证假设。

## 练习与验收

在隔离 API 中产生固定数量成功请求、少量 500 和一组慢请求，比较累计数、每秒速率、错误率和 p95。重启一个实例，确认速率没有出现无意义的负数。验收提交指标字典、标签白名单、时间窗口与预期曲线，并说明低流量、采集丢失和桶精度的限制。指标端点还应限制访问范围，避免暴露内部拓扑和业务统计。

官方参考：[埋点实践](https://prometheus.io/docs/practices/instrumentation/)、[指标命名](https://prometheus.io/docs/practices/naming/)、[直方图与分位数](https://prometheus.io/docs/practices/histograms/)。
