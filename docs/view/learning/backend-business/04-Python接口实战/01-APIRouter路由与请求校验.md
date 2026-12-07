---
title: APIRouter路由与订单请求校验
description: 从受限字节进入Pydantic模型，连接真实SaaS订单服务，拒绝客户端伪造价格和拥有者。
track: backend-business
stage: 04-Python接口实战
order: 41
date: 2026-12-07
sources:
  - https://fastapi.tiangolo.com/tutorial/bigger-applications/
  - https://docs.pydantic.dev/latest/concepts/strict_mode/
---

# APIRouter路由与订单请求校验

<MechanismDiagram id="saas-python-dependency-scope" title="FastAPI依赖：身份、租户选择、动作与资源查询" />

**读图：** 左列从已注册业务路由的共同Bearer依赖开始，验签与声明得到可信sub，再把租户选择器和sub交给成员/权限依赖；受限SQL最后同时限定tenant与必要的buyer。右列精确公开GET health与POST login；login自行验证密码建立身份，订单错误分支在不同关口拒绝。箭头是请求中授权证据的建立，不是把HTTP头转成可信成员；同一请求依赖结果可缓存，写Service仍在事务中再次检查授权。正文尺寸等网络门禁可先于这条业务链拒绝。

## 目标、前置与项目位置

本课结束时，你能启动订单API，指出方法与路径怎样选择处理器，并解释请求体为什么不能直接交给数据库。前置是HTTP、字典、函数注解和Python模块。下载[订单实验包](/learning/saas-orders-lab.zip)，进入 `saas-orders-lab/python`；对应仓库目录是 `examples/saas-orders-lab/python`。固定FastAPI0.128.0、Pydantic2.14.4、Uvicorn0.55.0，依赖以项目自己的 `uv.lock` 为准，不在主站或全局解释器中安装。

```powershell
uv sync --frozen --python 3.14
uv run --frozen python -m app.cli init
uv run --frozen uvicorn app.main:from_environment --factory --host 127.0.0.1 --port 3522
```

初始化只为本机fixture建库和随机签名秘密；重启不会把已扣库存重置为二。HTTP使用3522，另开终端运行客户端，不要在服务仍监听时再次启动相同端口。

## 路由表达业务动作，不接受任意状态赋值

`app/main.py` 创建 `APIRouter(prefix="/api/v1/orders")`，注册列表、创建、详情以及cancel/ship/receive命令。GET集合表示列表，POST集合表示创建，GET带ID表示详情；发货不是把整份订单PUT回去，更不是接受一个任意 `status` 字符串。协议入口小而明确，后续才能分别绑定权限和合法状态。

APIRouter是路由组织单元，`include_router` 才把它接到应用。Python文件之间的 `import` 不等于HTTP已注册；定义模型不等于收到过请求。应用工厂也不监听端口，真正监听由Uvicorn完成。把工厂和监听分开，使测试可以给同一实现注入临时数据库，不需要先手动启动固定进程。

## 三个关口：资源、结构与业务

网络进来的是字节。项目的ASGI中间件先给POST/PUT/PATCH设置16KiB保留正文和5秒读取预算，然后FastAPI解析JSON并让Pydantic验证形状。中间件提前拒绝与业务认证是不同层，所以大正文可能先得到413；不能声称所有非法请求一定先返回401。当前限制也不是整个进程内存、连接寿命或所有网络缓冲的硬上限。

结构校验使用严格模式和未知字段拒绝。下面是完整模型，可保存 `schema_demo.py` 在Python项目根运行：

```python
from pydantic import ValidationError
from app.schemas import CreateOrder

valid = CreateOrder.model_validate({"items": [{"skuId": "sku-1", "quantity": 1}]})
print(valid.model_dump())
for payload in [
    {"items": [{"skuId": "sku-1", "quantity": "1"}]},
    {"items": [{"skuId": "sku-1", "quantity": True}]},
    {"items": [{"skuId": "sku-1", "quantity": 1, "unitPriceMinor": 1}]},
    {"items": [{"skuId": "sku-1", "quantity": 1}], "ownerId": "buyer-b"},
]:
    try:
        CreateOrder.model_validate(payload)
    except ValidationError:
        print("rejected")
    else:
        raise AssertionError("invalid input was accepted")
```

执行 `uv run --frozen python schema_demo.py`，预期一份规范字典和四次rejected。布尔值在Python里与整数存在类型关系，`strict=True` 在这里防止把True当购买一件；数量文本也不自动转换。每单1至10个不同SKU、每项1至100件，重复SKU直接拒绝，避免重复行和指纹归一化出现歧义。

这些规则仍不决定商品是否存在、当前有多少库存、用户是否有权创建。Pydantic模型通过后，Service必须从所选租户的商品表取单价，再做库存和金额检查。请求不存在 `unitPriceMinor/totalMinor/buyerId/status` 输入字段，不能因为前端显示1990就信任它。服务端返回安全整数最小货币单位及CNY，货币位数与舍入属于业务契约，不靠浮点近似碰巧正确。

## 真实调用与结果

第二终端执行下面完整客户端脚本；本机签名CLI在下一课展开。第一次创建前库存足够时返回201，响应总价1990分；重复同key载荷返回200及同一创建响应快照。

```python
from pathlib import Path
import httpx
from app.main import locations
from app.security import issue_token

_, keyfile = locations()
token = issue_token("buyer-a", keyfile.read_bytes())
headers = {"Authorization": "Bearer " + token, "X-Tenant-Id": "tenant-a",
           "Idempotency-Key": "lesson-route-001"}
with httpx.Client(base_url="http://127.0.0.1:3522", trust_env=False) as client:
    response = client.post("/api/v1/orders", headers=headers,
                           json={"items": [{"skuId": "sku-1", "quantity": 1}]})
    print(response.status_code, response.json())
    response.raise_for_status()
    assert response.json()["data"]["totalMinor"] == 1990
```

## 故障、练习与验收

422表示头部或字段没有满足协议；409库存不足不是JSON错误；404商品不存在与订单不在可见范围又不同。排查先确认当前服务身份、路径、方法、媒体类型和原始响应，再看字段，不把所有失败catch成空列表。当前统一校验错误不回显整份用户正文，防止错误或日志携带私密数据。

练习提交数量零、文本一、额外价格、重复SKU和超过正文预算，记录状态与数据库是否增加订单。验收同时说明“能被解析”“通过结构校验”“库存和授权允许”三句话为何不同，并能沿 `router → schema → service` 找到实现。通过一次201不代表已经实现租户隔离或防超卖；这些保证分别在后续课验证。

[阶段目录](./index.md) · [下一课：全局Bearer](./02-全局Bearer与Depends公共例外.md)

