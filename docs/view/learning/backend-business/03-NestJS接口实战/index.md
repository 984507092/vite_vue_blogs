---
title: "NestJS接口实战：把框架能力接到同一订单领域"
description: "先写第一个login路由，再贯通Module、DI、DTO、全局Guard、Service事务和真实HTTP验收。"
track: "backend-business"
stage: "03-NestJS接口实战"
order: 0
date: 2026-12-07
sources:
  - https://docs.nestjs.com/faq/request-lifecycle
  - https://docs.nestjs.com/techniques/validation
---

# NestJS接口实战：把框架能力接到同一订单领域

第一次写Nest接口先读[从零编写login接口](./00-从零编写login接口.md)：按文件写DTO、AuthService与AuthController，计算完整POST路径，注册Module并公开登录例外，用PowerShell或本机Node fetch拿token读订单。随后五课把框架名词落实到订单请求：Guard验证身份/工作空间/能力，Pipe验证DTO，Controller翻译HTTP，Service调用事务领域，Filter输出稳定错误。

[下载SaaS订单完整实验包](/learning/saas-orders-lab.zip)。基线Node24、TS5.9.3、Nest11.2.12。包根目录执行 `npm ci --ignore-scripts`、`npm run setup`、`npm run build`、`npm test`，再 `npm run start:nest`；默认3521，Node默认3520。两套入口可共享同一SQLite文件，独立数据实验则使用不同ORDERS_DB。

0. [NestJS：从零编写login接口](./00-从零编写login接口.md)
1. [Module 与 DI](./01-Module与DI共享领域.md)
2. [DTO 与全局验证](./02-DTO与全局验证.md)
3. [全局 Guard 与路由权限](./03-全局Guard与路由权限.md)
4. [Controller 与 Service](./04-Controller与Service事务边界.md)
5. [异常映射与真实 HTTP 测试](./05-异常映射与真实HTTP测试.md)

没有接触Nest的读者可先看[Nest基础路线](../../nest/index.md)，已完成Node阶段的读者直接按五课顺序对照。统一请求items包含skuId与quantity；响应buyerId、unitPriceMinor、subtotalMinor与totalMinor由服务器确定。请求X-Tenant-Id只是选择器，SQLite memberships才是成员关系事实，领域写事务内会再次检查；固定角色权限表不是通用IAM平台。

重点实验是：容器真正构造应用并处理请求；字符串数字和多余字段422；旧token在membership撤销后403；买家不可发货而仓管未付款发货409；管理员受信fixture付款后才能走ship/receive；出错事务回滚后没有半成品。所有代码块均提供运行位置，源码路径写作包内路径，读者不需要打开仓库examples网页。

本阶段没有把本机HS256 fixture当生产SSO，没有公共paid接口，也没有真实支付/退款、Redis、MQ或PostgreSQL集成证明。outbox只是本地待处理事件，refund_pending表示仍需补偿。SQLite同步连接是学习正确性基线，部署前仍需迁移与真实环境验收。

[上一阶段：Node接口实战](../02-Node接口实战/index.md) · [返回课程总览](../index.md)

