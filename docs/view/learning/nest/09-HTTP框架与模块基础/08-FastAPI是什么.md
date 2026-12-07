---
title: FastAPI 是什么：Python ASGI 框架对照
description: 分清FastAPI与Fastify、ASGI与服务器、类型与校验，通过真实TestClient认识Python接口应用。
track: nest
stage: 09-HTTP框架与模块基础
order: 59
date: 2026-12-04
sources:
  - https://fastapi.tiangolo.com/
  - https://fastapi.tiangolo.com/tutorial/first-steps/
  - https://fastapi.tiangolo.com/tutorial/testing/
---

# FastAPI 是什么：Python ASGI 框架对照

<MechanismDiagram id="python-asgi-request-lifecycle" title="ASGI HTTP：scope、receive 和 send 连接应用与服务器" />

**读图：** 服务器解析连接与 HTTP，为一次请求创建 scope 并调用 ASGI 应用；应用通过 receive 取得可能分块的正文事件，经路由、解析校验和依赖处理进入 endpoint，再用 send 发出响应开始与正文。右列断开是单独事件，长任务还要由应用传播取消并清理。箭头表示协议事件交接，不是一次 receive 就有完整 JSON；HTTP scope 通常是一条请求，不能把复用连接当共享用户上下文。

## 先把名字、语言与角色分开

本课不要求已经熟悉 Python 框架，前置是函数、类型标注和 HTTP。目标是认识 Python 侧的接口开发方式，避免把 FastAPI 当成 Nest 的 FastifyAdapter。FastAPI 使用 Python，Fastify 使用 Node/JavaScript；Nest 的两种 HTTP 平台包连接的是 Node 宿主。两者可以在一个系统中通过 HTTP 协作，但不能交换导入语句或把一个 Python 对象直接传给 NestFactory。

FastAPI 构建 ASGI 应用，Starlette 提供基础 Web 能力，Pydantic 参与结构验证，Uvicorn 等服务器负责运行 ASGI 协议与网络监听。ASGI 是应用与服务器的接口约定，不等于某个固定服务器进程。创建 app 对象并定义路由之后，还要由服务器启动监听；TestClient 则在测试传输里驱动应用，不经过同样的网络路径。

## 类型、文档与真实输入

Python 类型标注本身不普遍强制运行检查。FastAPI 读取路由参数与 Pydantic 模型等声明，建立对应验证和接口文档，这是一项框架行为，不应推导为“所有 Python 注解都会自动校验”。接口声明越准确，文档和输入约束越容易对应；但身份授权、数据库事务与业务不变量仍需另写。

OpenAPI 描述请求与响应契约，可帮助客户端了解路径和结构。文档页面能打开不表示数据库可用、用户有权限或所有异常都正确；同样，自动文档不是生产安全审计。实验只返回框架名称与健康标记，并查询 OpenAPI 中是否包含笔记路由，让读者看到声明被框架读取的证据。

## 环境与最小应用

下载 [实验包](/learning/http-frameworks-lab.zip)，进入 python 子目录。要求 Python3.11+，本次使用3.12.13，uv.lock 固定 FastAPI0.165.1、httpx0.29.0、pytest9.2.0、Uvicorn0.55.0。不要把历史全局 Python 版本当成所有新读者的固定要求，也不要在博客 Node 目录安装这些 Python 包。

```sh
uv sync --frozen
uv run --frozen python lesson_08.py
uv run --frozen uvicorn app:app --host 127.0.0.1 --port 3546
```

最后一条仅在需要手动访问时启动，结束用 Ctrl+C。包内 app.py 是完整实现，含工厂、生命周期、模型和示例路由。最小独立版本可以写成下面这样，它说明应用对象与路由声明的基本关系。

监听由Uvicorn进程负责，FastAPI的app是被服务器调用的ASGI应用，不能写Express式app.listen。host与port指定服务器绑定，监听成功后仍要发请求验证路由与依赖；关闭服务器也不自动撤回已提交外部工作。Node侧的监听、错误与关闭对照见[监听与优雅退出](./24-监听与优雅退出.md)，两种语言的API分别使用，不能因服务都叫app就混用。

```python
from fastapi import FastAPI
app = FastAPI()

@app.get('/health')
async def health():
    return {'framework': 'fastapi', 'ok': True}
```

## 完整验证脚本

以下是包内 lesson_08.py 全文。它针对真实 create_app 构建的应用执行，而不是给一个字典起名为 HTTP 响应。

```python
from fastapi.testclient import TestClient
from app import create_app

with TestClient(create_app()) as client:
    assert client.get('/health').json() == {'framework': 'fastapi', 'ok': True}
    schema = client.get('/openapi.json').json()
    assert '/notes' in schema['paths']
    print('FastAPI ASGI application and generated OpenAPI verified')
```

使用上下文管理器让应用 lifespan 进入与退出。此测试验证路由、响应与文档生成；不经过 TCP、Uvicorn、TLS 或 Nginx，报告必须说明这一点。手动启动服务器后再从浏览器访问 /docs，属于另一层观察，不要把本测试自动算作已验证所有部署路径。

## 与 Nest 的学习关系

测试的应用工厂每次建立独立内存列表，避免不同测试相互污染；这是一项测试隔离设计。它不等于每个真实请求自动获得一份全新业务数据库，也不能证明多进程共享状态。以后接入存储时，仍需明确事务、连接和迁移的拥有者。

两者都能组织接口、依赖和校验，但 API 风格不同。Nest 通过类、装饰元数据和模块容器组织对象；FastAPI 常通过函数路由和 Depends 组织请求依赖。功能相似不代表生命周期规则一样，不能把 Nest 的 Singleton/Request/Transient 名称直接贴到每一个 FastAPI 函数上。学习时先用各框架原生概念解释，再做对应。

FastAPI 的 async def 同样不保证里面的同步数据库调用不阻塞。类型清晰和自动文档也不能承诺某个吞吐值；负载与真实依赖决定表现。下一课先验证输入，随后单独解释 sync def 与 async def 的调度，不把它们挤成一个“异步就更快”的口号。

练习在最小应用增加一个 GET /about，观察 OpenAPI 的路径变化，再请求不存在路径记录状态。验收说明 Python、ASGI应用、Uvicorn、Pydantic、TestClient 五者职责，并列出本次验证没有经过的网络层。参考：[FastAPI 测试](https://fastapi.tiangolo.com/tutorial/testing/)。

[上一课](./07-NestFastifyAdapter.md) · [下一课](./09-FastAPI路由与请求校验.md) · [阶段目录](./index.md)
