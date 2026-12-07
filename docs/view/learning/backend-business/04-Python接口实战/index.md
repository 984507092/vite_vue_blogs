---
title: Python SaaS订单接口实战
description: 用FastAPI、签名教学JWT与SQLite事务完成租户隔离、库存、幂等和订单命令。
track: backend-business
stage: 04-Python接口实战
order: 40
date: 2026-12-07
---

# Python SaaS订单接口实战

这六课围绕同一套真实HTTP API，不把各个概念拆成互相没有关系的伪代码。先看输入如何进入系统，再建立身份与租户范围，最后验证数据库与状态机的并发边界。前置是Python函数/模块、HTTP、JSON和基本SQL；第一次接触者可先读[Python学习路线](../../python/index.md)。

源码：[完整订单实验包](/learning/saas-orders-lab.zip)，解压后进入 `saas-orders-lab/python`。仓库实际位置是 `examples/saas-orders-lab/python`。Python项目有自己的 `pyproject.toml/uv.lock`，不依赖旁边Node或Nest实现。端口 **3522**；测试使用随机端口和临时数据库。

1. [APIRouter路由与请求校验](./01-APIRouter路由与请求校验.md)：字节、Pydantic模型与业务输入分层。
2. [全局Bearer与Depends公共例外](./02-全局Bearer与Depends公共例外.md)：验签、有效期与明确公共入口。
3. [租户成员与RBAC资源权限](./03-租户成员与RBAC资源权限.md)：选择器、成员关系、动作权限和资源范围。
4. [Service事务库存与幂等](./04-Service事务库存与幂等.md)：条件扣减与订单、审计、outbox共同提交。
5. [订单命令与支付状态机](./05-订单命令与支付状态机.md)：expectedVersion、受信支付、取消后迟到款。
6. [真实HTTP自动测试与运行](./06-真实HTTP自动测试与运行.md)：真实Uvicorn/TCP、故障注入、并发和可交接证据。

本阶段完成的是本机SQLite教学API，使用本地CLI签发的HS256 fixture token。没有真实OIDC IdP、PostgreSQL行锁、Redis、MQ投递、支付或退款平台联调；outbox只保存待投递事件。具体生产迁移应回到路线中对应专题，不能把模式名当作验收结果。

[返回企业后端路线](../index.md) · [从第一课开始](./01-APIRouter路由与请求校验.md)

