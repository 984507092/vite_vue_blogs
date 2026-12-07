---
title: FastAPI sync def 与 async def：调度与阻塞边界
description: 用真实线程身份和协作屏障验证同步路由、异步路由与直接函数调用的区别，不用耗时猜调度。
track: nest
stage: 09-HTTP框架与模块基础
order: 61
date: 2026-12-04
sources:
  - https://fastapi.tiangolo.com/async/
  - https://www.starlette.dev/threadpool/
  - https://docs.python.org/3/library/asyncio-task.html
---

# FastAPI sync def 与 async def：调度与阻塞边界

<MechanismDiagram id="python-asgi-request-lifecycle" title="ASGI HTTP：scope、receive 和 send 连接应用与服务器" />

**读图：** 服务器解析连接与 HTTP，为一次请求创建 scope 并调用 ASGI 应用；应用通过 receive 取得可能分块的正文事件，经路由、解析校验和依赖处理进入 endpoint，再用 send 发出响应开始与正文。右列断开是单独事件，长任务还要由应用传播取消并清理。箭头表示协议事件交接，不是一次 receive 就有完整 JSON；HTTP scope 通常是一条请求，不能把复用连接当共享用户上下文。

## 要解释的是谁调用函数

前置是 Python 函数、await 和 HTTP。目标不是记住“异步更快”，而是说明函数由 FastAPI 调度时，与在你自己的 async 函数里直接调用时，有什么区别。同步 def 路由由框架放到线程池执行，async def 路由在事件循环中执行；但一个普通辅助函数被你直接调用时，不会仅因为项目使用 FastAPI 就自动获得线程池。

这个区别对阻塞库非常重要。async def 中直接调用 time.sleep、同步文件库或同步数据库驱动，会占住事件循环线程；给函数名加 async 不会让其内部每一步自动异步。反过来，使用支持 await 的网络驱动时，应让出等待，让同一循环继续服务其他请求。语言语法、库API和框架调度需要一起看。

## 线程池不是无限并行

框架把同步工作放入线程池，有助于避免阻塞事件循环，但池容量、共享限制和外部连接数仍有限。大量慢同步调用会排队，占用内存与上游资源；不是改成 def 就能无限增加吞吐。CPU 密集的纯Python计算还受到解释器与执行模型等约束，必要时考虑进程、任务系统或适合的原生实现，而不是用更多await装饰计算。

取消请求也不保证已经开始的阻塞调用立即停止。数据库、文件或外部库是否可取消，要看真实API。给请求加超时只是限制等待结果的时间，不代表底层副作用已撤回。连接超时、业务预算和幂等策略应独立设计，不能将线程池隔离当成完整故障恢复。

## 用身份观察，而不用毫秒猜测

包内 lifespan 在应用事件循环线程记录 get_ident。同步路由、异步路由和直接辅助调用分别返回“当前是否为该线程”。这比断言同步一定慢多少毫秒更稳定。

```python
def thread_probe(loop_thread: int) -> dict[str, bool]:
    return {'in_loop_thread': get_ident() == loop_thread}

@application.get('/execution/sync')
def synchronous_handler():
    return thread_probe(application.state.loop_thread)

@application.get('/execution/async')
async def asynchronous_handler():
    await asyncio.sleep(0)
    return thread_probe(application.state.loop_thread)

@application.get('/execution/direct')
async def direct_helper_handler():
    return thread_probe(application.state.loop_thread)
```

完整导入和生命周期位于 app.py。direct 路由调用的是普通函数，却仍然在事件循环线程，这就是“谁负责调用”比“函数是不是普通def”更关键的证据。线程编号是进程内观察，不能写死为某个数，也不能推导为生产环境只有这些线程。

## 完整观察代码与预期

下载 [实验包](/learning/http-frameworks-lab.zip)，进入python，`uv sync --frozen` 后执行 `uv run --frozen python lesson_10.py`。

```python
from fastapi.testclient import TestClient
from app import create_app

with TestClient(create_app()) as client:
    synchronous = client.get('/execution/sync').json()
    asynchronous = client.get('/execution/async').json()
    direct = client.get('/execution/direct').json()
    assert synchronous['in_loop_thread'] is False
    assert asynchronous['in_loop_thread'] is True
    assert direct['in_loop_thread'] is True
    print({'sync_def': synchronous, 'async_def': asynchronous, 'direct_call': direct})
```

预期分别为False、True、True。TestClient上下文启动了真实ASGI生命周期，因此比较基准来自应用实际运行线程，而非测试主线程。这个结果不意味着线程池更快，只证明调度位置。具体数据库驱动和真实Uvicorn部署还需要各自验证。

## 再验证协作式等待

测试文件另用两个 ASGITransport 请求进入同一个事件屏障。第一个请求增加 entered 后 await Event，第二个才能进入、把计数增加到二并释放屏障。断言两者都看到二，证明等待期间让出了控制；不依赖某次运行花了几十毫秒。此一次双请求屏障只用于机制实验，不是生产分布式协调器。

把await换成阻塞等待可能使第二请求无法进入，甚至连同循环上的超时都无法及时执行。因此不要在长期运行的服务里随意做这种故障实验；在隔离副本、外部进程时间上限下观察，恢复后再跑测试。排错时保留堆栈、任务与线程身份，先确定阻塞发生在循环、池队列还是外部系统。

练习给三种库调用分类：异步HTTP客户端、同步文件读取、纯CPU计算，说明路由应怎样组织以及需要哪些容量限制。验收提交三项身份结果、屏障测试和未验证范围，不把单机调度证据扩张为吞吐或真实云服务承诺。参考：[FastAPI async说明](https://fastapi.tiangolo.com/async/)。

[上一课](./09-FastAPI路由与请求校验.md) · [下一课](./11-请求生命周期与正文响应.md) · [阶段目录](./index.md)
