---
title: 真实HTTP自动测试与运行
description: 在隔离SQLite和随机端口上启动Uvicorn，用TCP请求验证身份、权限、事务、状态机与真实并发。
track: backend-business
stage: 04-Python接口实战
order: 46
date: 2026-12-07
sources:
  - https://www.uvicorn.org/deployment/
  - https://docs.pytest.org/en/stable/how-to/fixtures.html
  - https://www.python-httpx.org/advanced/clients/
---

# 真实HTTP自动测试与运行

<MechanismDiagram id="saas-python-sqlite-create" title="Python订单创建：幂等与库存进入同一SQLite事务" />

**读图：** 左列BEGIN IMMEDIATE建立SQLite写事务，重新授权后查tenant+user+操作+key的幂等记录；已有同指纹返回原创建快照，不重复扣减。新请求从数据库定价并条件扣库存，再写订单、审计、outbox和原响应，全部成功才提交。右列任一异常走回滚，包含库存已扣后outbox失败。箭头表达同一个数据库原子范围，不是PostgreSQL行锁或外部支付/MQ共同事务；多请求可重叠但SQLite仍有单写者约束。

## 目标、前置与验证范围

前五课已经能从请求追到事务。本课要求把“我认为正确”变成别人能重复的证据。前置是pytest、HTTP状态、临时文件和线程基础。这里的真实HTTP指Uvicorn绑定loopback监听，httpx经TCP发请求；不是ASGITransport或TestClient在进程内直接调应用。它能发现真实路由、序列化和套接字生命周期问题，仍不是公网、TLS、浏览器或生产性能验收。

## 从锁文件重建，确认独立运行

进入解压包 `saas-orders-lab/python`，执行以下命令，不依赖旁边Node/Nest的node_modules或其他Python项目虚拟环境：

```powershell
uv sync --frozen --python 3.14
uv run --frozen python -m pytest -q
```

`uv.lock` 精确固定直接与传递依赖，并记录官方PyPI来源和哈希。这里实际Python3.14.3，项目允许3.12至3.14；不同受支持解释器也应运行测试，不把作者本机补丁当系统统一版本。安装提示跨盘无法hardlink时退为复制，影响安装方式，不意味着API事务失败。

测试首先以新临时目录创建SQLite和隔离签名secret，再构造应用。测试secret是公开的固定fixture，与CLI安全随机生成的运行密钥不同，不能拿测试值启动共享服务。套接字绑定 `127.0.0.1:0` 让操作系统分配端口，传给Uvicorn线程，等待 `server.started` 或明确失败期限后再发请求。不能sleep固定一秒就猜服务已准备好，也不要求用户先开3522。每个测试结束都设置退出、join线程、关闭监听并断言没有残留服务。

## 核心fixture怎样避免假证据

`tests/test_http.py` 保存完整可运行fixture和用例。这里截取它的责任而非替换整份测试：服务器和客户端在同一个测试进程内协调，但HTTP流量确实经过操作系统TCP，数据库文件和密钥每例独立。`httpx.Client(trust_env=False)` 防本机代理把loopback请求意外送到别处；客户端有请求期限，Uvicorn退出有总等待预算。

```python
from concurrent.futures import ThreadPoolExecutor
import httpx

def compete(base_url, token, index):
    with httpx.Client(base_url=base_url, timeout=10, trust_env=False) as client:
        return client.post("/api/v1/orders",
            headers={"Authorization": "Bearer " + token,
                     "X-Tenant-Id": "tenant-a", "Idempotency-Key": f"race-{index}"},
            json={"items": [{"skuId": "sku-1", "quantity": 1}]}).status_code

# 在全新fixture与有效token下：
# with ThreadPoolExecutor(max_workers=6) as pool:
#     statuses = list(pool.map(lambda i: compete(base_url, token, i), range(6)))
# assert sorted(statuses) == [201, 201, 409, 409, 409, 409]
```

这段是测试调用形状，完整fixture的base_url和token必须从实际启动结果取得；不能把注释里的上下文缺失片段当独立程序。直接执行仓库完整套件即可重复对应场景。线程并发使请求重叠，SQLite写事务仍串行；不要从“六线程测试”推导数据库支持六个写者同时提交。

## 验收矩阵比总数更重要

第一组身份测试包括无token、过期、错误密钥、伪造sub、错误audience，以及正确HMAC但header/payload为UTF-16/32的四种编码组合；必须401和Bearer挑战。第二组输入用参数化样本拒绝空items、零数量、布尔/文本数量、客户端价格、owner、status及重复SKU。额外正文超过16KiB返回413，命令缺expectedVersion或带非法字段422。

第三组权限同时覆盖buyer-b在tenant-a看不到buyer-a订单、跨租户404、非成员403、仓管不能创建、买家不能发货，以及membership删除后的旧token请求。第四组一致性检查同创建键只扣一次、不同载荷冲突，服务端总价1990、同事务审计/outbox、有效版本与非法状态边。

故障注入不暴露为HTTP调试参数。测试直接使用专用Service开关在库存扣后失败，另用SQLite触发器在outbox插入时失败，然后检查库存恢复、订单/明细/幂等/审计/outbox没有残留。返回500只是外层现象，数据库检查才证明没有部分提交。重开Store读同订单验证持久化，并确认初始化不把库存灌回二。

支付实验仅调用受信适配器：错误金额失败且不留事件，同事件重放无新增效果，同payment换新event只登记通知而不重复入账；事件改绑、payment跨租户/订单改绑及同订单另一payment都409。取消迟款保持取消且生成refund_pending。检查事件行数、capture行数、订单版本与outbox，不用响应相同代替副作用检查。它验证本地单capture协议，未实现多付补偿，也不证明支付签名、真实退款或第三方幂等服务。

## 手工3522运行与交接

完成自动测试后可运行README的init与Uvicorn命令。用CLI取得短期buyer token，创建、重复创建、GET详情；再用仓管和另一个买家请求同对象。要换全新数据，给专用 `SAAS_ORDERS_DB` 和 `SAAS_ORDERS_KEY_FILE` 路径，不删除共享目录或个人数据库。关闭用Ctrl+C，确认进程退出和3522释放，再启动下一版本。

交接记录应包含实际解释器、依赖版本、测试命令/退出码、失败数、端口与数据位置，以及哪些能力没接通。SQLite、fixture签名、落库outbox都是真实实现；真实IdP、PostgreSQL、Redis、MQ投递、支付退款和公网TLS均未在本项目完成。不要把模块存在或课程提到算作已验证。

## 练习与完成标准

新增两条并发取消请求，断言只有一个200、另一个409且库存只归还一次；再让一个有效步骤写审计失败，确认订单版本和状态一起回滚。若修改代码后测试仍全绿，检查期望是否来自需求、是否真的观察副作用，而不是把实现函数再调用一遍作为expected。

阶段完成标准是：能从干净目录安装并启动，自己重现401/403/404/409/422，展示库存、幂等与状态冲突的数据库证据，并说明事务与外部效果的边界。测试数量只是当前样本集大小，不替代安全评估或生产负载测试。

[上一课](./05-订单命令与支付状态机.md) · [阶段目录](./index.md) · [返回企业后端路线](../index.md)

