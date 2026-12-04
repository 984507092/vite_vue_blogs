---
title: "Python 高级阶段"
description: "学习并发、异步、Web、数据库、网络与工程交付。"
stage: "03-高级"
source: "D:/study/小满zs/Python Agent/docs/高级/README.md"
sourceType: "imported-guide"
checkDate: "2026-12-04"
---

# Python 高级阶段

学习并发、异步、Web、数据库、网络与工程交付。

[返回总路线](../index.md) · [排错手册](../99-排错参考/01-FAQ与排错手册.md)

## 按知识点学习

| 顺序 | 知识点 | 来源整理方式 |
| --- | --- | --- |
| 01 | [并发编程](./01-并发编程.md) | 独立知识点 |
| 02 | [异步编程](./02-异步编程.md) | 独立知识点 |
| 03 | [性能优化](./03-性能优化.md) | 独立知识点 |
| 04 | [HTTP与REST](./04-01-HTTP与REST.md) | 原 04-Web开发 · 第 1 / 4 部分 |
| 05 | [FastAPI请求响应与依赖](./04-02-FastAPI请求响应与依赖.md) | 原 04-Web开发 · 第 2 / 4 部分 |
| 06 | [中间件文件与鉴权](./04-03-中间件文件与鉴权.md) | 原 04-Web开发 · 第 3 / 4 部分 |
| 07 | [接口测试与Web验收](./04-04-接口测试与Web验收.md) | 原 04-Web开发 · 第 4 / 4 部分 |
| 08 | [SQL与索引](./05-01-SQL与索引.md) | 原 05-数据库与ORM · 第 1 / 4 部分 |
| 09 | [sqlite3与CRUD](./05-02-sqlite3与CRUD.md) | 原 05-数据库与ORM · 第 2 / 4 部分 |
| 10 | [SQLAlchemy模型查询与集成](./05-03-SQLAlchemy模型查询与集成.md) | 原 05-数据库与ORM · 第 3 / 4 部分 |
| 11 | [事务连接池与迁移](./05-04-事务连接池与迁移.md) | 原 05-数据库与ORM · 第 4 / 4 部分 |
| 12 | [打包发布](./06-打包发布.md) | 独立知识点 |
| 13 | [ASGI生产进程与代理](./07-01-ASGI生产进程与代理.md) | 原 07-部署与Docker · 第 1 / 3 部分 |
| 14 | [Docker与Compose](./07-02-Docker与Compose.md) | 原 07-部署与Docker · 第 2 / 3 部分 |
| 15 | [健康检查日志与交付验收](./07-03-健康检查日志与交付验收.md) | 原 07-部署与Docker · 第 3 / 3 部分 |
| 16 | [Web安全与依赖管理](./08-01-Web安全与依赖管理.md) | 原 08-安全与工程化 · 第 1 / 2 部分 |
| 17 | [代码质量与工程规范](./08-02-代码质量与工程规范.md) | 原 08-安全与工程化 · 第 2 / 2 部分 |
| 18 | [路由与 APIRouter](./09-路由与APIRouter.md) | 独立知识点 |
| 19 | [图形界面 Tkinter](./10-图形界面Tkinter.md) | 独立知识点 |
| 20 | [网络编程](./11-网络编程.md) | 独立知识点 |
| 21 | [电子邮件](./12-电子邮件.md) | 独立知识点 |

## 原阶段导读（保留）

> **来源说明**：本页整理自用户提供的本地资料「高级/README.md」，原写作日期未记录；2026-12-04 仅为导入核对日期。正文保留原有作者口吻、署名、代码及技术图片链接，不代表本站原创。原文中的“本机”、Python 2.7 / 3.14.3、py 启动器及测试输出属于来源作者当时的环境记录；请先在自己的终端检查版本，再创建项目虚拟环境。文中代码与命令用于学习，不会在导入时执行。

# Python 高级阶段导读

> 一句话：解决「会写单机脚本」到「能写并发程序、能开发接口、能打包部署」之间的断层。

## 1. 本阶段定位

基础和进阶阶段，你写的是「一个人、一台机器、跑一次就结束」的脚本。高级阶段要面对的是另一类问题：

| 真实问题 | 需要的能力 | 对应篇目 |
|---|---|---|
| 程序在等网络、等磁盘，CPU 闲着却只能一件一件做 | 并发、异步 | 01、02 |
| 代码能跑，但数据量一大就慢得不能用 | 性能分析与优化 | 03 |
| 别人要调用你的功能，不能只给一个 py 文件 | HTTP 接口开发 | 04 |
| 数据不能只放在内存和 txt 里 | 数据库与 ORM | 05 |
| 代码要给同事安装、要给服务器使用 | 打包与发布 | 06 |
| 服务要 7×24 小时稳定运行 | 部署上线 | 07 |
| 上线后不能一攻就破 | 安全基础 | 08 |

一句话验收标准：**能独立写出一个可并发、可测试、可打包、可部署的 API 服务，并能说清楚它在什么情况下会变慢、会出错。**

## 2. 前置要求

开始本阶段之前，请确认下面几项不是「听说过」，而是「亲手写过」：

- 能用类和对象组织代码，理解继承、组合、抽象基类
- 理解生成器的 `yield`，知道迭代器和可迭代对象的区别
- 会写装饰器，知道 `functools.wraps` 的作用
- 会使用类型注解，能看懂 `list[str]`、`dict[str, int]`、`Optional`
- 会用 `py -m venv` 创建虚拟环境，会用 `pip install`
- 知道 HTTP 请求和响应的基本结构，分得清 GET 和 POST
- 能看懂英文报错，会根据 traceback 找到出错行

如果上面有任意一项不熟，先回到 `../02-进阶.md` 补齐，不要硬闯。并发和异步会放大基础漏洞：一个没理解的闭包，在回调里就会变成难查的 bug。

## 3. 本机环境

这台机器的终端里，`python` 命令指向 Python 2.7，**绝对不要用**。所有命令统一使用 `py`：

```powershell
py --version
```

预期输出：

```text
Python 3.14.3
```

确认解释器路径和位数：

```powershell
py -c "import sys, platform; print(sys.executable); print(platform.architecture())"
```

确认关键标准库可用：

```powershell
py -c "import asyncio, threading, multiprocessing, concurrent.futures; print('ok')"
```

如果输出 `ok`，环境就没有问题。

### 3.1 创建独立虚拟环境

每个练习项目单独建一个环境，避免包装到全局：

```powershell
cd "d:\study\小满zs\Python Agent"
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install --upgrade pip
```

如果 PowerShell 提示「禁止运行脚本」，只为当前窗口放开一次：

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

退出环境：

```powershell
deactivate
```

### 3.2 本阶段会用到的第三方包

| 包 | 用途 | 安装命令 | 何时需要 |
|---|---|---|---|
| `httpx` | 同步/异步 HTTP 客户端 | `py -m pip install httpx` | 02、04 |
| `aiofiles` | 异步文件读写 | `py -m pip install aiofiles` | 02 |
| `fastapi` | 开发 HTTP 接口 | `py -m pip install fastapi` | 04 |
| `uvicorn` | 运行 ASGI 服务 | `py -m pip install uvicorn` | 04、07 |
| `sqlalchemy` | ORM 与数据库访问 | `py -m pip install sqlalchemy` | 05 |
| `pytest` | 自动化测试 | `py -m pip install pytest` | 全程 |
| `ruff` | 代码检查与格式化 | `py -m pip install ruff` | 全程 |
| `build`、`twine` | 构建与发布包 | `py -m pip install build twine` | 06 |
| `numpy` | 数值向量化计算 | `py -m pip install numpy` | 03 |

一次性装齐也可以：

```powershell
py -m pip install httpx aiofiles fastapi uvicorn sqlalchemy pytest ruff build twine numpy
```

国内网络慢时加镜像：

```powershell
py -m pip install httpx -i https://pypi.tuna.tsinghua.edu.cn/simple
```

### 3.3 环境自检脚本

把下面代码保存为 `check_env.py`，一次性确认版本和依赖：

```python
import importlib.util
import platform
import sys

print("Python:", sys.version.split()[0])
print("系统:", platform.system(), platform.release())
print("解释器:", sys.executable)

if sys.version_info < (3, 10):
    raise SystemExit("版本过低，本阶段示例需要 Python 3.10 以上")

packages = ["httpx", "aiofiles", "fastapi", "uvicorn", "sqlalchemy", "pytest", "numpy"]
for name in packages:
    exists = importlib.util.find_spec(name) is not None
    print(f"{name:12} {'已安装' if exists else '未安装'}")
```

运行：

```powershell
py check_env.py
```

缺少的包按上表安装即可，不影响其他篇目的阅读。

## 4. 文件导航

本阶段共 12 篇，编号与文件对应如下，均可直达阅读。

| 编号 | 文件 | 核心内容 | 学完能做到 |
|---|---|---|---|
| 01 | [01-并发编程.md](01-并发编程.md) | IO/CPU 任务判断、GIL、threading、锁、queue、线程池、多进程、进程间通信 | 面对批量任务能选对线程/进程方案，写出没有竞态的并发代码 |
| 02 | [02-异步编程.md](02-异步编程.md) | 协程、事件循环、gather、TaskGroup、超时取消、httpx、asyncio.Queue | 用单线程处理成千上万个网络请求，不阻塞事件循环 |
| 03 | [03-性能优化.md](03-性能优化.md) | 复杂度、timeit、cProfile、tracemalloc、缓存、生成器、`__slots__`、向量化 | 先测量再优化，能定位热点并把关键路径提速数倍 |
| 04 | [04-Web开发.md](04-01-HTTP与REST.md) | HTTP 语义、FastAPI 路由、Pydantic 校验、依赖注入、中间件、CORS | 独立开发一套带校验、分页、错误处理的 REST 接口 |
| 05 | [05-数据库与ORM.md](05-01-SQL与索引.md) | SQL 基础、SQLite、SQLAlchemy ORM、MySQL/PostgreSQL、事务、索引、连接池、迁移 | 把接口数据落到数据库，避免 N+1 和注入风险 |
| 06 | [06-打包发布.md](06-打包发布.md) | `pyproject.toml`、可编辑安装、wheel、版本号、发布到 PyPI/私有源 | 把工具库打包成别人 `pip install` 就能用的分发包 |
| 07 | [07-部署与Docker.md](07-01-ASGI生产进程与代理.md) | uvicorn/gunicorn、Docker、环境变量、Nginx、日志、健康检查、CI | 把本地服务部署到服务器，能滚动更新和排查线上问题 |
| 08 | [08-安全与工程化.md](08-01-Web安全与依赖管理.md) | 注入、XSS、密码哈希、越权、限流、依赖漏洞、密钥管理 | 上线前做一次安全检查，堵住最常见的高危漏洞 |
| 09 | [09-路由与APIRouter.md](09-路由与APIRouter.md) | 路由表、三层结构、APIRouter 参数、prefix 拼接、注册顺序、路径匹配、路由分组与版本化 | 能把接口按业务拆成多个路由模块，能定位 404/405/422 的路由原因 |
| 10 | [10-图形界面Tkinter.md](10-图形界面Tkinter.md) | 窗口与组件树、pack/grid/place、事件绑定、变量类、对话框、综合待办清单、PyInstaller | 能写出带交互和持久化的桌面小工具，并打包成 exe |
| 11 | [11-网络编程.md](11-网络编程.md) | TCP/UDP、socket 流程、粘包与消息边界、多客户端并发、用 socket 手写 HTTP 客户端 | 能写本机通信程序，理解 HTTP 在 socket 之上是怎么工作的 |
| 12 | [12-电子邮件.md](12-电子邮件.md) | SMTP/POP3/IMAP、授权码、email 构造、附件、smtplib 发信、poplib/imaplib 收信 | 能自动发送带附件的邮件，并读取和解析收件箱 |

### 4.1 篇目之间的依赖关系

| 篇目 | 直接依赖 | 说明 |
|---|---|---|
| 01 并发 | 进阶篇的类、函数、异常 | 独立可读，建议最先学 |
| 02 异步 | 01 的 IO/CPU 判断 | 不理解阻塞，就理解不了 `await` |
| 03 性能 | 01、02 | 优化手段里包含并发与多进程 |
| 04 Web | 02 的协程 | FastAPI 的 `async def` 就是协程 |
| 05 数据库 | 04 的接口 | 先有接口，再谈数据持久化 |
| 06 打包 | 05 的完整项目结构 | 有项目才需要打包 |
| 07 部署 | 04、06 | 先有接口和依赖清单，才能上线 |
| 08 安全 | 04、05 | 针对接口和数据做防护 |

不需要严格按编号顺序读，但不要跳过 01 直接学 02，也不要在不会协程时硬啃 FastAPI 异步路由。

## 5. 学习顺序建议

推荐路线：

```text
01 并发 ──► 02 异步 ──► 04 Web ──► 05 数据库 ──► 06 打包 ──► 07 部署 ──► 08 安全
                │
                └──► 03 性能（工具箱，建议在 01、02 之后穿插阅读）
```

为什么这样排：

1. **先并发、后异步**：不理解「IO 等待」和「CPU 计算」的区别，就不知道异步到底在解决什么。01 建立地图，02 才讲得通。
2. **异步之后立刻学 Web**：FastAPI 的路由就是协程，刚学完 `async def` 就去写接口，知识立刻落地。
3. **Web 之后学数据库**：接口没有数据就是空壳，此时学 ORM 最有动力。
4. **数据库之后打包**：项目有了完整结构，打包才有东西可打。
5. **打包之后部署**：先能产出安装包/镜像，再谈上线。
6. **安全贯穿始终，最后集中补**：写接口时就要有安全意识，08 负责系统收口。
7. **03 是工具篇**：不必等全部学完。建议在 01、02 之后先读一遍，建立「先测量再优化」的习惯，之后每篇遇到性能问题回来查。

如果你只有一周时间，按这个最小路径走：

```text
Day 1-2：01 并发（线程池 + 多进程）
Day 3-4：02 异步（gather + httpx）
Day 5：04 Web（FastAPI 增删改查）
Day 6：05 数据库（SQLite + ORM）
Day 7：06/07 打包与 Docker 跑通
```

03 和 08 在之后的项目里反复回看。

### 5.1 三周学习节奏

| 时间 | 主任务 | 产出 | 检查点 |
|---|---|---|---|
| 第 1 周 | 01 并发、02 异步 | 线程池批量任务、异步百请求脚本 | 能解释竞态和阻塞 |
| 第 2 周 | 03 性能、04 Web、05 数据库 | 带指标日志的 FastAPI 增删改查 | 接口能通过 `/docs` 调通 |
| 第 3 周 | 06 打包、07 部署、08 安全 | wheel 包、Docker 镜像、安全检查表 | 容器内服务可访问 |

每天的学习闭环建议：

1. 用 10 分钟读完当天概念和对比表
2. 用 30 分钟手敲示例，改参数看输出
3. 用 20 分钟做一个小变体（换数据结构、换并发方案）
4. 用 10 分钟记录当天踩的坑

## 6. 每篇怎么用

每一篇都遵循同一套结构，建议按顺序使用：

| 环节 | 你要做什么 | 判断标准 |
|---|---|---|
| 概念 | 先读文字和对比表 | 能用自己的话解释「它解决什么问题」 |
| 代码 | 把示例亲手敲进文件并运行 | 输出与文中一致，能改动参数观察变化 |
| 对比表 | 遮住右列，自己先填 | 能说出每种方案的适用边界 |
| 常见坑 | 对照自己过去的报错 | 至少能认出三个曾经踩过的坑 |
| 自测清单 | 不看答案独立完成 | 6 题中至少完成 5 题 |

不要复制粘贴运行一遍就算学会。并发和异步的坑，只有亲手制造过（比如去掉锁、在协程里写 `time.sleep`）才记得住。

## 7. 建议的练习目录

```
advanced-labs/
├── 01_concurrency/
│   ├── thread_basic.py
│   ├── race_and_lock.py
│   ├── producer_consumer.py
│   └── process_pool.py
├── 02_asyncio/
│   ├── gather_demo.py
│   ├── timeout_cancel.py
│   ├── async_http.py
│   └── async_queue.py
├── 03_perf/
│   ├── profile_demo.py
│   └── memory_demo.py
└── requirements.txt
```

每个文件只放一个主题，文件名用英文，注释用中文。这样三个月后回来还能看懂。

## 8. 并发方案速览

正式学习 01 之前，先看一眼全局地图，混个眼熟即可：

| 方案 | 一句话 | 适合 | 不适合 |
|---|---|---|---|
| `threading` | 多个线程，共享内存 | IO 等待、任务数几十个 | 纯 Python 计算 |
| `ThreadPoolExecutor` | 带任务队列的线程池 | 批量下载、批量请求 | CPU 密集 |
| `multiprocessing` | 多进程，各自独立内存 | CPU 密集、吃满多核 | 频繁传大对象 |
| `asyncio` | 单线程事件循环调度协程 | 高并发网络 IO | 阻塞库、CPU 计算 |

记住一条判断链：

```text
任务在等 IO 吗？
├── 是：并发量小（几十）──► 线程池
│        并发量大（上千）──► asyncio
└── 否：纯计算 ──► 多进程
```

### 8.1 术语表

| 术语 | 含义 | 容易混淆的点 |
|---|---|---|
| 并发 | 同时处理多个任务的结构 | 单核也能并发 |
| 并行 | 同一时刻在多个核上执行 | 需要多进程或 free-threaded 构建 |
| GIL | CPython 全局解释器锁 | 只限制字节码执行，不限制 IO 等待 |
| 竞态条件 | 结果依赖线程调度顺序 | 不加锁的 `+=` 就会触发 |
| 协程 | 可暂停、可恢复的函数 | 调用后不会立刻执行 |
| 事件循环 | 调度协程的单线程循环 | 一个线程只能有一个运行中的循环 |
| 阻塞 | 占用当前线程直到完成 | 协程里阻塞会卡住整个循环 |
| 上下文切换 | 保存/恢复执行现场 | 线程多了成本明显 |

## 9. 阶段项目

学完 01 至 07 后，用一个项目把所有知识串起来：

**并发 URL 健康检查服务**

要求：

- 读取一个 URL 列表文件，用异步或线程池并发检查状态码
- 统计成功、失败、超时数量，结果写入 SQLite
- 用 FastAPI 提供 `POST /checks` 和 `GET /checks/{id}` 两个接口
- 用 Pydantic 校验输入，错误返回 422
- 用 pytest 覆盖核心逻辑，外部请求用 mock
- 用 `pyproject.toml` 管理依赖，写 Dockerfile
- 提供 `/health` 健康检查接口和请求耗时日志

### 9.1 接口草案

```text
POST /checks
请求体：
{
  "urls": ["https://example.com", "https://httpbin.org/status/500"],
  "timeout": 5
}
响应体：
{
  "id": 1,
  "total": 2,
  "success": 1,
  "failed": 1,
  "elapsed": 0.83
}

GET /checks/1
响应体：
{
  "id": 1,
  "items": [
    {"url": "https://example.com", "status": 200, "ok": true},
    {"url": "https://httpbin.org/status/500", "status": 500, "ok": false}
  ]
}

GET /health
响应体：
{"status": "ok"}
```

先把这个草案写成 Pydantic 模型，再补路由和数据库，项目就不会边写边改结构。

验收标准：

1. 检查 100 个 URL 的总耗时接近最慢的那个，而不是所有耗时之和
2. 任意一个 URL 超时不会拖垮整批任务
3. 接口收到非法 URL 时返回明确的 422，而不是 500
4. `docker run` 后能通过浏览器访问 `/docs`
5. 代码里没有硬编码密钥

## 10. 常见问题

**问：并发和并行是一回事吗？**

不是。并发是「同时处理多件事」的结构，并行是「同一时刻真的在多核上执行」。单核也能并发（快速切换），多进程才能并行。

**问：学了 asyncio 还需要线程吗？**

需要。大量成熟的库仍然是同步的（很多数据库驱动、SDK、文件操作）。异步程序里遇到同步库，最终还是要用线程池兜底。

**问：多线程能不能加速纯计算？**

默认 CPython 不能，因为 GIL 限制同一时刻只有一个线程执行字节码。纯计算请用多进程。Python 3.13 起提供了实验性的 free-threaded 构建，但默认安装包仍然带 GIL，初学阶段按「有 GIL」处理。

**问：为什么不直接所有任务都上多进程？**

进程启动和通信开销大，内存不共享，传参要序列化。IO 密集任务用多进程是杀鸡用牛刀，反而更慢。

**问：异步代码为什么一写错就整个服务卡住？**

因为事件循环只有一个线程。你在协程里调用 `time.sleep` 或同步网络请求，整个循环都被这个调用占住，其他协程全部排队。

## 11. 学完自检

- [ ] 能用一个表格判断任务是 IO 密集还是 CPU 密集
- [ ] 能解释 GIL 的限制，以及为什么多线程仍能加速网络请求
- [ ] 能写出带 `Lock` 的计数器，并解释不加锁为什么会少
- [ ] 能用 `ThreadPoolExecutor` 并发处理 100 个任务并收集异常
- [ ] 能在 Windows 上正确写出多进程入口
- [ ] 能解释「调用协程函数不会执行」这句话
- [ ] 能用 `gather` 把 3 秒的串行任务压到 1 秒
- [ ] 知道在协程里调用阻塞函数该怎么办
- [ ] 能用 `cProfile` 找出程序最耗时的函数
- [ ] 能说出至少五种不改业务逻辑就能提速的手段

## 12. 下一篇

从并发开始：[01-并发编程.md](01-并发编程.md)。

> 学习提醒：高级阶段的知识点不是「背下来」的，而是「用出来」的。每读一个概念，就问自己一句：我手上哪个脚本可以用它改写？
