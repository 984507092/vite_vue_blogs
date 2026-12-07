---
title: "异步与ASGI"
description: "理解协程、事件循环与 ASGI 的分工，正确隔离阻塞 SQLite 操作。"
track: fullstack
stage: "04-后端服务开发"
order: 5
date: 2026-12-07
sources:
  - "https://docs.python.org/3/library/asyncio-task.html"
  - "https://fastapi.tiangolo.com/async/"
  - "https://asgi.readthedocs.io/en/latest/introduction.html"
---

# 异步与ASGI

<MechanismDiagram id="fullstack-asgi-thread-boundary" title="ASGI 执行：异步端点与同步线程入口" />

**读图：** Uvicorn 接收连接后按 ASGI 事件调用应用，FastAPI 再解析路由和依赖。异步端点在事件循环任务中推进，应等待支持异步的操作；由框架调用的同步端点或同步依赖交给工作线程。自己在 async 端点直接调用阻塞函数仍占当前线程，并不会因为函数写成 def 就自动卸载。同步 SQLite 操作应在一次线程调用内打开、执行、提交或回滚并关闭，线程池也需要容量与超时预算。

<MechanismDiagram id="python-asyncio" title="asyncio 的协作式调度" />

**读图：** 调用 async 函数先得到协程对象，它可被当前 Task 直接 await，也可包装为新的 Task 调度。运行中的协程在真正等待尚未完成的 awaitable 时让出控制权，若有其他就绪任务它们才有机会推进；若等待对象已经完成，不应假定每次 await 都必然切换任务。I/O 就绪可恢复原任务，并不要求期间存在其他 Task。取消以异常形式进入协程，同步长计算仍可阻塞事件循环。

## 协程在等待时让出执行机会

前置是函数和异常，本篇先用标准库观察并发，再连接到服务运行方式。调用 `async def` 定义的函数会产生协程对象，函数体需要被 await 或调度后才真正执行。事件循环在协程等待可异步处理的操作时安排别的任务，适合网络 I/O；它不是看到 async 就自动把任何函数变成非阻塞。

ASGI 是服务器与 Python 应用之间的异步接口约定，描述连接信息、接收事件和发送事件。Uvicorn 实现服务器，FastAPI 基于 Starlette 组织路由与依赖。HTTP 请求、WebSocket 和应用生命周期都可以通过这一体系表达。协议支持异步，不代表应用里每一个数据库驱动都支持异步。

## 可直接运行的调度实验

保存为 `async_demo.py`，在已准备的环境执行 `uv run --locked python async_demo.py`。不需要联网，也不写业务数据。

```python
import asyncio
import time

def blocking_read():
    time.sleep(0.12)
    return "blocking I/O finished"

async def heartbeat():
    for number in range(3):
        await asyncio.sleep(0.02)
        print("tick", number)
    return "heartbeat finished"

async def main():
    results = await asyncio.gather(
        asyncio.to_thread(blocking_read),
        heartbeat(),
    )
    print(results)

asyncio.run(main())
```

预期先看到三条 tick，再输出按 gather 参数顺序排列的结果列表。阻塞等待在线程中发生，事件循环仍可以推进心跳。把 `asyncio.to_thread(blocking_read)` 替换成一个协程包装器，而包装器内部直接调用 blocking_read，会先卡住循环；仅在函数外面加 async 不会改变 time.sleep 的性质。

## FastAPI如何执行def与async def

FastAPI 调用同步的 `def` 路由或同步依赖时，会通过工作线程池执行；`async def` 路由在事件循环中执行，里面应等待真正支持异步的库。普通辅助函数并不会因为被 async 路由调用而自动进入线程池，只有框架调度的对应入口享受这项安排。这也是本项目让 SQLite 路由保持 def 的原因。

标准库 sqlite3 是阻塞 API。配套服务把一次连接的打开、查询、提交或回滚、关闭都封装在同一个同步仓储操作内，整个操作由路由线程完成。没有把一个连接先在依赖线程创建、再拿到另一个线程执行，也没有关闭 sqlite3 的线程检查来掩盖共享连接问题。启动初始化则显式使用 `run_in_threadpool`。

## 并发还有资源上限

线程池容量有限，慢 SQL 会占住线程；把所有工作移到线程并不等于无限吞吐。CPU 密集计算一般需要进程、专门工作服务或释放 GIL 的原生库，不能指望普通 Python 线程自然获得线性加速。多 Uvicorn worker 是多个进程，各有内存与连接，模块全局任务列表也会变成互不一致的副本。

取消协程同样不保证已经开始的线程调用立即停止。数据库需要自己的超时，外部请求需要连接和读取超时，长任务需要可恢复的状态。客户端断开连接后，一个同步写操作仍可能完成，因此创建接口还需要幂等键。不能把请求超时理解为服务器一定没有产生结果。

## 练习与验收

给实验增加一个异步等待任务，观察结果顺序和实际打印顺序为何不同；再有意阻塞一次循环，比较心跳。验收需要说清服务器、ASGI 协议、框架和驱动各自职责，并能判断一个调用到底在哪里执行、等待什么、取消后谁负责收尾。配套 SQLite 并发测试验证本地串行写入的结果，不是 PostgreSQL 行锁或高并发性能验收。

## 官方参考

[asyncio 任务](https://docs.python.org/3/library/asyncio-task.html) 说明调度与取消；[FastAPI 并发与异步](https://fastapi.tiangolo.com/async/) 和 [ASGI 简介](https://asgi.readthedocs.io/en/latest/introduction.html) 说明服务边界。

[返回Python路线](./index.md) · [下一篇：FastAPI路由与请求](./06-FastAPI路由与请求.md)
