---
title: "Depends依赖与资源"
description: "用依赖图组织认证与共享规则，辨认请求缓存、yield 清理和资源所属作用域。"
track: fullstack
stage: "04-后端服务开发"
order: 7
date: 2026-12-07
sources:
  - "https://fastapi.tiangolo.com/tutorial/dependencies/"
  - "https://fastapi.tiangolo.com/tutorial/dependencies/dependencies-with-yield/"
  - "https://fastapi.tiangolo.com/advanced/testing-dependencies/"
---

# Depends依赖与资源

<MechanismDiagram id="fullstack-depends-scope" title="Depends：请求复用与 yield 清理作用域" />

**读图：** 先沿依赖图取得本请求的依赖结果，同一依赖默认可在请求内复用，不能把它当成应用级单例。yield 前建立资源，端点使用后按选定作用域进入 finally：function 在处理器结束后、发送响应前清理，request 通常在响应发送后清理。流式正文若还在读资源，就不能提前关闭。箭头说明正常展开及异常清理边界，不保证线程绑定资源能跨依赖阶段使用，后台任务也应另开自己拥有的资源。

<MechanismDiagram id="python-context-cleanup" title="with 协议：进入成功后，正常和异常都走退出逻辑" />

**读图：** 管理器先进入并建立资源，只有进入成功才执行 with 体。正常返回和体内异常都调用相应退出逻辑；右列表示异常信息交给退出方法，返回真值可抑制异常，否则向外传播。contextmanager 的生成器必须恰好 yield 一次，清理放 finally。箭头描述解释器正常展开控制流，不能覆盖 SIGKILL、进程崩溃或断电，也不保证关闭动作自己不会失败。

## 依赖描述取得值的过程

前置是函数、类型标注、FastAPI 路由和异常。依赖注入表示由框架先执行某个函数，取得认证主体、配置或服务对象，再传给路由。`Depends(current_owner)` 传入函数本身，不能写成 `Depends(current_owner())`，后者会在定义路由时提前调用。依赖可以再依赖其他函数，框架据此组织执行顺序与错误传播。

同一请求中，相同依赖通常会复用一次计算结果；这叫请求级缓存，不是跨用户的全局缓存。把 owner 读取放在依赖中可以复用认证规则，但它仍然需要从当前请求获取凭据。关闭依赖缓存只应用于确实要重复计算的场景，不能当成修复共享状态错误的万能开关。

## 观察yield和缓存的完整实验

在项目环境保存 `dependency_demo.py`，执行 `uv run --locked python dependency_demo.py`。这里的资源只是普通字典，允许跨线程传递；它没有模拟数据库连接的线程限制。

```python
from typing import Annotated
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

app = FastAPI()
events = []

def get_resource():
    events.append("open")
    try:
        yield {"label": "per-request"}
    finally:
        events.append("close")

Resource = Annotated[dict, Depends(get_resource, scope="function")]

@app.get("/demo")
def demo(first: Resource, second: Resource):
    return {"label": first["label"], "same": first is second}

with TestClient(app) as client:
    response = client.get("/demo")
    print(response.json())
    print(events)
```

预期响应为 `{'label': 'per-request', 'same': True}`，事件只有 `['open', 'close']`。两个参数共享同一请求的依赖结果，yield 前负责准备，finally 在作用域结束时清理，即使路由抛出异常也会执行。示例显式使用 function 作用域，在路由执行结束、响应发送之前清理；锁定 FastAPI 版本支持这一参数。

## 作用域必须匹配使用者

带 yield 的依赖默认采用 request 作用域，清理通常发生在响应发送之后；function 作用域可以更早释放不再需要的资源。流式响应若在发送过程中继续读取资源，就不能提前关闭它。依赖链也受作用域约束：长寿命资源不能依赖已经销毁的短寿命资源，框架会检查某些不合法组合。

后台任务不能假设请求依赖永远可用，应只接收资源标识并自行创建、关闭连接。应用级客户端或连接池适合由 lifespan 持有，在启动时建立、关闭时释放；请求级依赖负责取得它们或分配短期会话。把所有对象都写成 yield 依赖，会混淆究竟是谁拥有资源，也会增加测试理解成本。

## 配套项目为何不直接yield SQLite连接

标准库 sqlite3 默认要求连接在创建线程使用。同步依赖和同步路由虽然都会使用线程池，却不保证每次都恰好是同一线程。因此项目只把认证主体作为普通字符串传入，仓储操作在自己的同步调用内完成打开、查询、事务与关闭，避免把线程绑定连接作为跨阶段依赖传递。

异步数据库驱动或明确管理线程的连接池可以选择另一种会话模型，但要按驱动约束实现。不要为了让报错消失就关闭线程检查，再让多个请求并发使用同一个连接。依赖注入帮助组织获取过程，不会替开发者提供事务隔离或自动线程安全。

## 练习与验收

给实验增加会抛出 HTTPException 的路由，检查 close 仍记录；再调用两次正常路由，观察每次请求各有一次 open 与 close。验收需要解释请求缓存与模块单例区别、function 与 request 清理时间区别，并能说明测试结束为什么必须清空 `dependency_overrides`。正式接口测试会保留真实临时 SQLite，仅替换身份入口，避免把存储正确性一起替换掉。

## 官方参考

[依赖注入](https://fastapi.tiangolo.com/tutorial/dependencies/)、[yield 依赖生命周期](https://fastapi.tiangolo.com/tutorial/dependencies/dependencies-with-yield/) 与 [测试时替换依赖](https://fastapi.tiangolo.com/advanced/testing-dependencies/) 说明这些边界。

[返回Python路线](./index.md) · [下一篇：认证授权与归属](./08-认证授权与归属.md)
