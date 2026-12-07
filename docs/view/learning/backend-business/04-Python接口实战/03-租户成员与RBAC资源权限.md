---
title: 租户成员与RBAC资源权限
description: 从可信sub到租户选择、成员查询和限定资源SQL，阻止同租户他人订单及跨租户越权。
track: backend-business
stage: 04-Python接口实战
order: 43
date: 2026-12-07
sources:
  - https://fastapi.tiangolo.com/tutorial/dependencies/
  - https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/
---

# 租户成员与RBAC资源权限

<MechanismDiagram id="saas-python-dependency-scope" title="FastAPI依赖：身份、租户选择、动作与资源查询" />

**读图：** 左列从已注册业务路由的共同Bearer依赖开始，验签与声明得到可信sub，再把租户选择器和sub交给成员/权限依赖；受限SQL最后同时限定tenant与必要的buyer。右列精确公开GET health与POST login；login自行验证密码建立身份，订单错误分支在不同关口拒绝。箭头是请求中授权证据的建立，不是把HTTP头转成可信成员；同一请求依赖结果可缓存，写Service仍在事务中再次检查授权。正文尺寸等网络门禁可先于这条业务链拒绝。

## 目标与先修

本课把上一课的可信身份推进到具体资源。学完后，你应能解释“已登录”“是当前租户成员”“有发货权限”“这张订单在我的范围内”四个条件，亲手验证它们不能互相代替。前置是Bearer、SQL WHERE和依赖函数。示例使用buyer-b同时加入两个租户，刻意让同一主体跨组织切换，从而暴露只校验一次登录就信任请求头的漏洞。

## 选择租户不代表加入租户

`X-Tenant-Id` 是选择器。客户端可以提交tenant-a或tenant-b，服务仍从 `memberships JOIN users` 查当前sub是否为该租户active成员以及角色。角色不是从 `X-Role`、请求body或token中的任意额外字段读取。buyer-a只属于tenant-a，buyer-b属于tenant-a和tenant-b，warehouse-a只属于tenant-a。

`Actor` 只保存受信user_id与经格式检查的tenant_id，不把刚才查到的角色长期缓存到单例。`permission("orders:create")` 生成FastAPI依赖，对本次操作做动作检查；Service在写事务内部再调用同一授权规则，以免用路由检查来替代真正写入边界。这样测试、CLI或未来队列调用用例时，也必须给出明确主体，而不是偷用全局currentUser。

RBAC把角色映射为动作集合：买家读、建、取消、收货；仓管读和发货。允许动作仍不意味着可操作所有订单。买家的查询必须同时带 `tenant_id` 和 `buyer_id`，仓管也始终带tenant_id。当前业务没有跨租户平台管理员，不能因为角色名字听起来高级就省掉范围条件。

## 把资源权限放进查询

`SELECT ... WHERE id=?` 后把结果交给控制器比较，是容易遗漏的设计。当前 `_load` 的基本SQL从 `tenant_id=? AND id=?` 开始，买家再追加buyer条件，查询不到统一404。列表同样从租户/主体条件开始，不能先返回全库再让浏览器过滤。即使攻击者猜到真实UUID，也拿不到其他主体正文；随机ID降低可猜测性，不是授权机制。

以下完整实验用临时数据库，实际调用同一Service，不需要启动HTTP，也不碰默认状态。保存 `scope_demo.py` 并运行：

```python
from pathlib import Path
from tempfile import TemporaryDirectory
from app.errors import DomainError
from app.service import Actor, OrderService
from app.storage import Store

with TemporaryDirectory() as folder:
    service = OrderService(Store(Path(folder) / "scope.sqlite3"))
    alice = Actor("buyer-a", "tenant-a")
    bob_same = Actor("buyer-b", "tenant-a")
    bob_other = Actor("buyer-b", "tenant-b")
    order, _ = service.create(alice, [{"skuId": "sku-1", "quantity": 1}], "scope-example")
    assert service.list(bob_same) == []
    for actor in [bob_same, bob_other]:
        try:
            service.get(actor, order["id"])
        except DomainError as error:
            assert error.status == 404
            print("not visible")
        else:
            raise AssertionError("resource escaped its scope")
    assert service.get(Actor("warehouse-a", "tenant-a"), order["id"])["id"] == order["id"]
    try:
        service.authorize(Actor("buyer-a", "tenant-b"), "orders:read")
    except DomainError as error:
        assert error.status == 403
        print("not a member")
```

两次not visible分别检验同租户他人和跨租户资源；not a member检验租户选择不是成员证据。仓管可以读取本租户订单，这只是明确业务政策，不推广为所有系统仓管都能读所有客户资料。

## 授权与版本是两种判断

买家对别人的取消请求先通过自己的cancel动作权限，却在受限资源查询得到404。仓管创建订单则直接403。仓管发货自己的租户但订单未付款，权限成立后状态机返回409。权限失败和状态失败分别表示“不能做这个动作”和“这个对象现在不能这样变”，前端可以给不同提示，但服务端必须始终执行。

同理，expectedVersion不是权限证明。知道当前版本的其他买家仍没有资源权；租户成员撤销后旧token还可能签名有效，但下一次membership查询应失败。请求中已进行到某个数据库快照时，撤权的即时生效时点还与事务和并发政策有关，本项目不宣传跨分布式系统绝对瞬时撤权。

## 故障、练习与验收

用三个fixture身份访问同一订单，至少记录无身份401、非成员403、无动作403、同租户他人404和跨租户404。再删除buyer-a membership，复用同一个未过期token请求列表，应得到403；恢复应由受信数据库管理操作完成，不允许用户自己提交role修复。真实HTTP套件已覆盖这个撤销场景，重启也不会重新灌回已删除成员。

练习给仓管增加“只能读待发货列表”的需求，先写策略再修改受限查询和用例，避免只隐藏按钮。验收展示相关WHERE条件、RBAC集合及真实请求结果，说明缓存、导出、消息工作者和未来WebSocket入口同样要携带受信租户/主体。授权不是控制器文件里的一个装饰，而是所有数据入口都遵守的约束。

[上一课](./02-全局Bearer与Depends公共例外.md) · [阶段目录](./index.md) · [下一课：事务库存与幂等](./04-Service事务库存与幂等.md)

