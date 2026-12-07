---
title: 运维与架构专题
description: 深入日志治理、监控告警、Kubernetes、分布式一致性与系统设计取舍。
track: fullstack
stage: 12-专题说明
order: 3
date: 2026-12-07
sources:
  - https://kubernetes.io/docs/concepts/
  - https://opentelemetry.io/docs/
  - https://prometheus.io/docs/practices/instrumentation/
---

# 运维与架构专题

先完成[部署与交付](../../07-部署与交付/index.md)、[可观测性与维护](../../08-可观测性与维护/index.md)和[系统设计与架构](../../09-系统设计与架构/index.md)。

这些专题用于在已经理解单机交付、可观测性和模块边界之后深入学习。Kubernetes 和微服务都不是开始全栈开发的前置条件；先能可靠运行一个 API 与数据库，再讨论如何管理更多副本、节点和服务，理解会更扎实。

1. [日志采集与脱敏](./01-日志采集与脱敏.md)：追踪日志从进程到查询平台的全路径。
2. [监控指标与告警设计](./02-监控指标与告警设计.md)：控制采集成本，建立可行动的响应策略。
3. [Kubernetes 控制平面](./03-Kubernetes控制平面.md)：理解声明状态与协调循环。
4. [Pod 与 Deployment](./04-Pod与Deployment.md)：认识调度单位、控制器和副本替换。
5. [Service 与流量入口](./05-Service与流量入口.md)：解释集群发现、入口控制器和路由。
6. [探针资源与滚动发布](./06-探针资源与滚动发布.md)：把就绪、资源边界和发布安全连接起来。
7. [微服务与分布式一致性](./07-微服务与分布式一致性.md)：用幂等、outbox 和补偿处理部分失败。
8. [系统设计方法与取舍](./08-系统设计方法与取舍.md)：把需求、容量、故障和成本串成可评审方案。

YAML、PromQL 和命令均为教学示例，只有在自己新建的隔离环境中核对前提后才执行。示例不会修改当前电脑的 Docker 或 Kubernetes，也不表示已经完成云端、生产容量或高可用验收。

[返回全栈课程](/view/learning/fullstack/)
