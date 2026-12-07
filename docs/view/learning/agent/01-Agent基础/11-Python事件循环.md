---
title: "Python asyncio 事件循环：并发与取消"
description: "区分 Python 异步调度与 LLM 工具循环，理解 await、超时和取消传播。"
track: agent
stage: "01-Agent基础"
order: 11
date: 2026-12-04
sources:
  - https://docs.python.org/3/library/asyncio-task.html
  - https://docs.python.org/3/library/concurrent.futures.html
---

# Python asyncio 事件循环：并发与取消

<MechanismDiagram id="python-asyncio" title="asyncio 的协作式调度" />

**读图：** 调用 async 函数先得到协程对象，它可被当前 Task 直接 await，也可包装为新的 Task 调度。运行中的协程在真正等待尚未完成的 awaitable 时让出控制权，若有其他就绪任务它们才有机会推进；若等待对象已经完成，不应假定每次 await 都必然切换任务。I/O 就绪可恢复原任务，并不要求期间存在其他 Task。取消以异常形式进入协程，同步长计算仍可阻塞事件循环。

## 本课目标与前置

区分 Python 异步调度与 LLM 工具循环，理解 await、超时和取消传播。

前置：[10 LLM 工具循环：决策、执行与停止](10-LLM工具循环.md)；会运行 Python 脚本，理解字典、列表和异常。

## 两种循环属于不同层次

LLM 工具循环是业务控制：观察、选择动作、执行、再观察。Python asyncio 事件循环是运行时调度：让多个协程在等待 IO 时交出执行权。一个 Agent 可以用同步代码实现，也可以把模型请求和工具请求放进协程；用了 asyncio 并不自动成为 Agent，Agent 的每一轮也不必对应事件循环的一次迭代。分清层次才能正确定位超时与阻塞。

async def 调用后得到协程对象，不会因为写了函数名就并发运行。await 等待一个结果，create_task 安排任务运行，TaskGroup 管理一组任务的生命周期。协程在 await 可等待操作时让出控制，若里面执行长时间计算或 time.sleep，整个线程的其他任务可能被阻塞。异步不是让所有代码免费并行，更不是增加 CPU 核心。

独立 IO 可并发：例如同时读取两份已授权文档。依赖前一步结果的操作必须等待：先搜索得到 ID，再读取对应文档。写操作并发还可能发生竞争，需要事务、版本和幂等。不能因为模型一次返回多个调用就直接 gather，必须先检查数据依赖、共享资源和权限后果。

## 超时不是外部回滚

超时一般取消当前等待，但远端请求可能已经到达服务器，写入可能完成。取消本地协程、取消传输和撤销业务操作是不同事情。读请求可以明确失败重试，写请求应通过幂等键或操作状态查询恢复。不要捕获所有异常后继续执行，让取消信号被吞掉；清理资源可放 finally，但不能在其中悄悄重启动作。

任务组可以在一个子任务失败时取消兄弟任务，但要了解取消如何传播。已取得的只读结果可以留作部分结果，业务是否允许部分成功应事先规定。限并发也要与速率限制区分：同时最多四个请求，不代表每分钟不会超过额度。总期限、每次请求超时、队列等待超时也分别影响任务体验。

下面两个模拟读取通过 sleep 让出执行权，再展示一个超时请求。计时只说明当前机器的观察，不作为性能保证；为了测试稳定，断言结果和超时类别，不硬编码毫秒级时长。真实网络工具应继续使用同样取消与清理约定。

## 机制拆解

### 协作调度

asyncio 主要依靠任务主动在等待点让出线程。阻塞库可放到合适线程中，但线程超时不一定能中止其内部工作；CPU 密集任务通常需要进程或其他计算架构。

### TaskGroup

结构化并发把子任务生命周期绑到作用域，离开时不会留下未管理任务。错误聚合和取消需明确处理，不能只创建任务后丢掉引用，最终不知道哪些操作仍在运行。

### 取消传播

CancelledError 是控制信号，通常清理后继续传播。业务失败和用户取消应不同记录；取消后仍可能需要查询远端操作状态，避免用户以为没有执行。

### 可观测并发

每个任务有独立 ID、开始结束时间和资源范围。日志不要只写总耗时；需要知道排队、网络与模型分别花多久，才判断应优化并发还是减少不必要调用。

## 完整最小实验

两个模拟读取并发完成，再对慢读取设置超时。

保存为 `examples/agent-lab/lessons/lesson_11.py`。在仓库根目录执行 `py -3 examples/agent-lab/lessons/lesson_11.py`，macOS/Linux 可把 `py -3` 换为 `python3`。下面包含完整脚本，没有省略号或待填函数。Python 标准库实验不连接真实模型，不把模拟决策声称为智能能力或线上验证。

```python
import asyncio
async def read(name, delay):
    await asyncio.sleep(delay)
    return name
async def main():
    async with asyncio.TaskGroup() as group:
        first = group.create_task(read("doc-a", 0.01))
        second = group.create_task(read("doc-b", 0.01))
    print([first.result(), second.result()])
    try:
        async with asyncio.timeout(0.005):
            await read("slow", 0.1)
    except TimeoutError:
        print("timed_out")
asyncio.run(main())
```

### 输入与预期输出

输出 doc-a、doc-b 组成的列表，随后为 timed_out；需要 Python 3.11+。

### 逐步读懂结果

TaskGroup 退出时两个读取已结束，所以 result 可安全访问。超时上下文把取消转换为 TimeoutError，外层记录状态。两个读取没有共享写入，因此并发不会产生版本冲突。

## 边界、失败与什么时候不用

在协程里调用同步阻塞函数会卡住其他任务。超时不能证明服务器没写入。不要用短睡眠测量作为负载结论，真实系统需要限流、连接池和实际网络错误用例。

少量同步计算不必异步化；大量等待 IO 的模型和工具调用可受益。使用前先确认所用库支持异步及取消，明确任务组失败是否允许部分结果，避免为了并发增加难以恢复的副作用。

## 练习与验收

让一个读取抛错，观察兄弟任务取消；添加 finally 记录清理。再把依赖读取拆成先查 ID 后读取，说明为什么这两步不能随意同时启动。

不要只记录“运行成功”：先写下本页的输入、期望状态和允许的副作用，再运行正常与失败两个分支。把终端实际输出、错误类型和修正理由放入学习记录；若用真实模型替换模拟函数，要保留同一套执行契约，并增加模型响应校验、使用量、超时及权限日志。模型更换后重跑行为验证，不能把一次离线样例当作不同模型的共同保证。

## 官方参考与继续学习

- [官方参考 1](https://docs.python.org/3/library/asyncio-task.html)
- [官方参考 2](https://docs.python.org/3/library/concurrent.futures.html)

资料核对日期为 2026-12-04。协议、SDK 和模型能力以使用时的官方版本为准；课程不硬编码名为 latest 的模型，不要求把密钥写进代码。

上一课：[10 LLM 工具循环：决策、执行与停止](10-LLM工具循环.md)

下一课：[12 Harness：宿主执行外壳负责什么](../02-执行系统/12-Harness宿主执行外壳.md)

[阶段目录](./index.md) · [Agent 总路线](../index.md)
