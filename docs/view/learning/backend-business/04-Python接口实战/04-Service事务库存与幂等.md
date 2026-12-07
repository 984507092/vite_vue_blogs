---
title: Service事务库存与幂等
description: 用SQLite条件库存更新及共同事务，验证并发创建、重试恢复和审计outbox不会部分提交。
track: backend-business
stage: 04-Python接口实战
order: 44
date: 2026-12-07
sources:
  - https://www.sqlite.org/lang_transaction.html
  - https://www.sqlite.org/isolation.html
---

# Service事务库存与幂等

<MechanismDiagram id="saas-python-sqlite-create" title="Python订单创建：幂等与库存进入同一SQLite事务" />

**读图：** 左列BEGIN IMMEDIATE建立SQLite写事务，重新授权后查tenant+user+操作+key的幂等记录；已有同指纹返回原创建快照，不重复扣减。新请求从数据库定价并条件扣库存，再写订单、审计、outbox和原响应，全部成功才提交。右列任一异常走回滚，包含库存已扣后outbox失败。箭头表达同一个数据库原子范围，不是PostgreSQL行锁或外部支付/MQ共同事务；多请求可重叠但SQLite仍有单写者约束。

## 目标与前置

前置是受限查询、SQL约束和上一课的Actor。本课从“一个请求得到201”推进到“多个请求同时到来仍不超卖，失败也不留下半张订单”。需要说清三个独立概念：事务让本数据库的相关修改共同提交；条件更新保护库存和版本前提；幂等键识别同一逻辑创建的重复投递。三者相互配合，没有一个能替代另外两个。

## 为什么使用短同步Service

SQLite驱动 `sqlite3` 是同步接口。本项目用普通 `def` 路由和依赖，由FastAPI在相应线程池中调用，不在 `async def` 里直接执行同步SQL。每个用例取得自己的短连接，打开foreign_keys和5秒busy_timeout，不让不同请求共享同一个Connection事务。线程池不是无限容量，也不使CPU或SQLite写入自动多路并行。

写事务使用 `BEGIN IMMEDIATE` 提前取得SQLite写事务资格。相同数据库文件仍有单写者约束，竞争者可能等待或失败，不能把“异步框架”误解为每个订单都可无限并行写。这里故意选择容易观察的教学模型；PostgreSQL行锁、锁顺序、隔离级别和死锁重试需要另做数据库验收，不能从本套测试外推。

连接生命周期和事务生命周期也要分开。`Store.connect()` 在finally关闭连接；`Store.transaction()` 在正常路径COMMIT，异常路径ROLLBACK，然后再关闭。释放连接不是自动成功提交，数据库引擎、驱动和上下文管理器的具体契约应看实际代码，而不是凭一个with关键字猜测。

## 一次创建的事务顺序

进入事务后先重新验证membership及create动作，再查幂等记录。幂等作用域是 `tenant_id + user_id + operation + key`：两个用户恰好选同一个键不会共用订单，创建和未来另一类操作也不混用。键限制1至128个受控ASCII字符，原载荷按SKU排序并规范JSON，再计算SHA-256指纹；排序使商品行顺序不影响本次定义的购物语义。

如果记录已存在，同指纹返回**原创建响应快照**，不再次扣库存，也不再追加审计/outbox。订单后来发货后，同创建键仍返回当时快照，这不是实时详情；需要当前状态就GET订单。不应把重试响应悄悄改成另一种接口含义。相同键不同数量则409，不能“看起来都是同一商品”就复用结果。

新请求从当前租户商品表读取价格，用最小单位整数计算总额并检查安全范围，再执行下列核心条件更新：

```sql
UPDATE products
SET stock = stock - ?
WHERE tenant_id = ? AND sku_id = ? AND stock >= ?;
```

只有影响一行才证明本次预留成功。先在Python判断库存足够再无条件减，是典型检查与修改分离；两个执行者都可能拿到旧事实。数据库CHECK约束 `stock>=0` 是另一道保护，也不能代替检查影响行数和正确失败响应。多个SKU在同一事务内逐项处理，后面商品失败会把前面已扣数量一起回滚。

随后插入订单与明细，保留服务器价格快照；写审计和待投递事件，保存幂等原响应，最后提交。事务内没有真实支付HTTP或MQ发送，否则远端延迟会长时间占写资格，而且数据库无法回滚远端已完成的动作。

## 可直接运行的回滚实验

下面用真实SQLite触发器在outbox插入时拒绝，验证失败发生在库存和订单写入之后，仍然没有部分提交。保存 `transaction_demo.py` 到Python项目根：

```python
from pathlib import Path
from tempfile import TemporaryDirectory
import sqlite3
from app.service import Actor, OrderService
from app.storage import Store

with TemporaryDirectory() as folder:
    store = Store(Path(folder) / "atomic.sqlite3")
    service = OrderService(store)
    actor = Actor("buyer-a", "tenant-a")
    with store.connect() as conn:
        conn.execute("CREATE TRIGGER stop_outbox BEFORE INSERT ON outbox "
                     "BEGIN SELECT RAISE(ABORT,'controlled failure'); END")
    try:
        service.create(actor, [{"skuId": "sku-1", "quantity": 1}], "rollback-demo")
    except sqlite3.IntegrityError:
        pass
    else:
        raise AssertionError("the injected failure did not occur")
    with store.connect() as conn:
        assert conn.execute("SELECT stock FROM products WHERE tenant_id='tenant-a'").fetchone()[0] == 2
        for table in ["orders", "order_items", "idempotency", "audit_events", "outbox"]:
            assert conn.execute("SELECT COUNT(*) FROM " + table).fetchone()[0] == 0
        conn.execute("DROP TRIGGER stop_outbox")
    first, created = service.create(actor, [{"skuId": "sku-1", "quantity": 1}], "rollback-demo")
    again, repeated = service.create(actor, [{"skuId": "sku-1", "quantity": 1}], "rollback-demo")
    assert created is True and repeated is False and first == again
    print("rollback then safe retry: verified")
```

此实验拼接的表名来自代码内固定白名单，不来自用户输入。真实API查询值使用参数绑定。执行 `uv run --frozen python transaction_demo.py`，应得到verified；如果只测返回500而不检查数据库，就无法证明库存和审计真的回滚。

## Outbox不是已发消息

当前outbox只存稳定eventId、schemaVersion、tenantId、orderId和订单版本，`published_at` 保持空。它与业务共同提交，解决的是“数据已改却没有待投递事实记录”的缝隙，不表示有人已经消费。未来投递器发送后崩溃、尚未标记时仍会重复，需要受限认领、退避、保留、消费者幂等和实际MQ验收。

同样，本地幂等表没有替外部支付平台制造幂等。多数据库或远程副作用要沿真实原子范围设计，不可把“所有代码写在一个Python函数”称作分布式事务。5秒锁等待超过后返回503，客户端是否重试要保留原幂等键；换一个新键可能把原本已提交但响应丢失的订单再创建一次。

## 练习与验收

运行真实HTTP并发测试，让六个不同键同时抢tenant-a的两份库存，期望恰好两次201、四次409、最终库存零；让四个相同键抢tenant-b，期望只有一个订单与一次扣减。再观察触发器失败后的全部表与用同键恢复成功。

验收提交请求结果、库存和订单计数、回滚表状态以及原创建快照，说明这些证据只覆盖本机SQLite；不能写成PostgreSQL行锁或压力吞吐已验证。下一课用相同事务技术保护命令状态和版本。

[上一课](./03-租户成员与RBAC资源权限.md) · [阶段目录](./index.md) · [下一课：订单状态机](./05-订单命令与支付状态机.md)

