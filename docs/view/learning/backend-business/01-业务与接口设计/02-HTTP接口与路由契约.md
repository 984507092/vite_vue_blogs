---
title: HTTP接口与路由契约
description: 从HTTP请求写到路径参数、DTO、权限、幂等和明确的状态码。
track: backend-business
stage: 01-业务与接口设计
order: 2
---

# HTTP接口与路由契约

> 第一次写接口，先跟着做：[从零写login与注册路由](../01-业务与接口设计/00-第一个接口与路由入门.md)。按文件创建、请求参数、处理函数、运行和测试步骤，完成真实账号密码登录，再带Token访问订单。

<MechanismDiagram id="saas-request-boundaries" title="订单请求：从路由到已提交业务结果" />

**读图：** 自上而下跟踪一次HTTP请求：框架匹配方法和路径，验证凭证后查成员关系，再判断操作权限。输入校验与Guard的具体先后依框架而异；图强调职责，不能读成三个框架统一的钩子时序。Service在事务内检查数据归属和业务状态，提交后才能返回已受理结果；外部副作用由持久化事件推动。

接口是客户端与服务端对请求、响应和错误的约定。路由是将 method + path 匹配到处理函数的规则。先读[业务模型](./01-订单业务边界与领域模型.md)，再把一句“创建订单”拆成可执行的协议。

## 同一个路径可以对应不同处理器

| 方法与路径 | 输入 | 服务端授权与效果 |
| --- | --- | --- |
| `GET /health` | 无 | 公共健康检查，不返回配置和密钥 |
| `POST /api/v1/orders` | items、Idempotency-Key | `orders:create`；价格服务端计算、预留库存 |
| `GET /api/v1/orders` | 有界分页 | `orders:read`；买家只看本人，仓管仅本租户 |
| `GET /api/v1/orders/:id` | 路径id | 租户+数据归属限定查询 |
| `POST /api/v1/orders/:id/cancel` | expectedVersion | 本人、待付款，释放预留 |
| `POST /api/v1/orders/:id/ship` | expectedVersion | 仓管、已付款，登记发货 |
| `POST /api/v1/orders/:id/receive` | expectedVersion | 本人、已发货，完成履约 |

这里 `:id` 是路由框架里的参数标记，真实 URL 是 `/api/v1/orders/ord_123`。接口不提供通用“任意修改状态”的 PATCH；不同命令拥有不同的权限、前置条件和副作用。

## 创建请求与响应

```http
POST /api/v1/orders HTTP/1.1
Authorization: Bearer <access-token>
X-Tenant-Id: tenant-a
Idempotency-Key: checkout-20261207-001
Content-Type: application/json

{"items":[{"skuId":"sku-1","quantity":1}]}
```

```json
{
  "data": {
    "id": "ord_123",
    "tenantId": "tenant-a",
    "buyerId": "buyer-a",
    "items": [{"skuId":"sku-1","quantity":1,"unitPriceMinor":1990}],
    "totalMinor": 1990,
    "currency": "CNY",
    "status": "pending_payment",
    "paymentStatus": "unpaid",
    "version": 1
  }
}
```

此处是公共概念契约；三栈实现输出字段以各自 README 和真实 HTTP 测试为准。价格、buyerId、tenantId 与状态不能由请求体覆盖。`X-Tenant-Id` 只选择当前租户，服务端必须查 membership 后才能形成可信上下文。`Idempotency-Key` 解决重试；`expectedVersion` 解决旧页面覆盖，二者不是同一个机制。

## 状态码是调用方的恢复依据

| 状态 | 含义 | 调用方动作 |
| --- | --- | --- |
| 201 / 200 | 新建 / 查询或成功重放 | 使用服务端data与version |
| 401 | 缺少、过期、无效凭证 | 刷新或重新登录 |
| 403 | 无租户成员资格或缺操作权限 | 停止重试、提示权限 |
| 404 | 不存在或不在可见资源范围 | 不泄漏其他租户是否有该订单 |
| 409 | 库存不足、版本旧、非法状态或key冲突 | 重新读取并让用户决定 |
| 422 | 请求结构或值不合法 | 修正输入 |
| 429 / 503 | 限流 / 暂不可用 | 按Retry-After和有界退避重试 |

错误体至少包含稳定的 `code` 和可读消息，可增加 requestId。不要把数据库SQL、堆栈、token和其他租户记录返回客户端。业务数据统一放 `data`；不要让不同端点随意混用 `result`。

## 动手验收

将同一创建请求发送两次，必须得到同一订单；改数量但复用 key，必须409。换成其他租户后查询原id，必须拒绝或404。路由不存在应404，已知路径方法不允许的行为应记录在框架测试中，不能误以为“服务启动成功”就是接口完成。

实现入口：[Node](../02-Node接口实战/index.md)、[NestJS](../03-NestJS接口实战/index.md)、[Python](../04-Python接口实战/index.md)。HTTP语义可查[标准 RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html)。
