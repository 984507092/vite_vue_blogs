---
title: "Node接口实战：从HTTP到订单事务"
description: "原生HTTP、Express Router、Koa Router三种方式写login，再贯通输入、认证、权限和订单事务。"
track: "backend-business"
stage: "02-Node接口实战"
order: 0
date: 2026-12-07
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
  - https://nodejs.org/docs/latest-v24.x/api/sqlite.html
---

# Node接口实战：从HTTP到订单事务

第一次写接口先读[从零编写login接口](./00-从零编写login接口.md)：从文件位置、完整路由、读取JSON、查账号与验密码，到发送POST获得token，再带Bearer读取订单。地址栏GET和文档4186端口不能代替调用后端POST。随后五课围绕同一个SaaS订单：认证用户选择工作空间，买家创建并预占库存，受信支付适配器确认资金，仓管发货，买家收货。

[下载完整SaaS订单实验包](/learning/saas-orders-lab.zip)。基线Node24，默认Node端口3520、Nest端口3521；两个入口复用SQLite领域模块，能够共享本机文件数据库。解压后在根目录依次运行 `npm ci --ignore-scripts`、`npm run setup`、`npm run build`、`npm test`，再 `npm run start:node`。README给出完整请求步骤。源码路径使用包内相对位置说明，本站不把仓库examples路径当网页链接。

1. [Node原生HTTP：路由表与login](./00-从零编写login接口.md)
2. [Express Router：挂载与login](./00a-ExpressRouter登录接口.md)
3. [Koa Router：中间件与login](./00b-KoaRouter登录接口.md)
4. [原生 HTTP 路由](./01-原生HTTP路由与协议.md)
5. [输入校验与幂等键](./02-输入校验与幂等键.md)
6. [全局 Bearer 与租户上下文](./03-全局Bearer与租户上下文.md)
7. [路由权限与资源归属](./04-路由权限与资源归属.md)
8. [SQLite 事务与 HTTP 验收](./05-SQLite事务与HTTP验收.md)

建议先回看[Node基础路线](../../node/index.md)中的HTTP请求、异步错误与数据精度。本阶段将这些能力连接到真实约束：价格是整数分且由服务器计算；Idempotency-Key防重复创建；expectedVersion与状态机防止非法修改；tenant和owner同时限制查询。章节顺序是请求实际走过的顺序，不能跳过认证就认为拥有对象权限。

完成后的可观察结果应包括：同键重试只保留一张订单；同租户其他买家及跨租户详情404；买家发货403；未付款发货409；三次竞争创建只成功两次；注入提交前错误时库存、订单、幂等、审计和outbox一起回滚。单看一次201不足以验收这些不变量。

本项目的签名issuer、支付回调由本机受信fixture模拟；不会给公共用户提供paid接口。outbox仅保存待处理意图，没有真实MQ与退款执行。PostgreSQL、Redis、企业SSO均未联调；同目录可选材料不代表运行时已切换。SQLite同步调用和单写入者使它适合学习正确性，尚未证明生产吞吐和高可用。

[返回课程总览](../index.md) · [下一阶段：NestJS接口实战](../03-NestJS接口实战/index.md)

