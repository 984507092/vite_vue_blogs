---
title: 系统设计与架构
description: 从需求和质量属性出发，设计 WorkspaceHub 的模块边界、数据归属与扩展路径。
track: fullstack
stage: 09-系统设计与架构
order: 9
date: 2026-12-07
sources:
  - https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/
  - https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record
---

# 系统设计与架构

架构不是先画很多服务方框，而是决定什么需求值得付出什么成本。WorkspaceHub 先以 Vue 3、Node.js 和 PostgreSQL 形成清晰的模块化单体，等到组织、性能或隔离需求出现证据，再评估扩容和服务拆分。

1. [需求与质量属性](./01-需求与质量属性.md)：把“快、稳、安全”写成可验证场景。
2. [模块化单体](./02-模块化单体.md)：让一个部署单元内部保有明确边界。
3. [领域边界与数据所有权](./03-领域边界与数据所有权.md)：明确谁能改变业务事实。
4. [多租户权限](./04-多租户权限.md)：让每条读取与写入都保留租户隔离。
5. [容量估算](./05-容量估算.md)：用数量级、分布和测量发现瓶颈。
6. [负载均衡与无状态扩展](./06-负载均衡与无状态扩展.md)：增加实例时保持正确性。
7. [微服务拆分](./07-微服务拆分.md)：在真实收益与分布式成本之间作决定。
8. [架构决策记录](./08-架构决策记录.md)：让未来维护者理解决定如何形成。

阶段验收是一份可讨论的设计：需求场景、模块与数据图、容量假设、故障路径、候选方案和决策记录。图中的每条连线都应说明协议、权限和失败行为，每个新增组件都应回答它解决了什么已知问题。

[返回全栈课程](/view/learning/fullstack/)
