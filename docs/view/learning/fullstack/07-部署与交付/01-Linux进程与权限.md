---
title: Linux 进程与权限
description: 理解进程、服务身份、文件权限与信号，建立 Node.js 服务运行的基本模型。
track: fullstack
stage: 07-部署与交付
order: 1
date: 2026-12-07
sources:
  - https://man7.org/linux/man-pages/man7/credentials.7.html
  - https://man7.org/linux/man-pages/man7/signal.7.html
  - https://nodejs.org/api/process.html
---

# Linux 进程与权限

<MechanismDiagram id="fullstack-linux-access-signals" title="Linux进程：执行身份、资源权限与停止信号" />

**读图：** 沿左侧从启动意图读到运行：进程携带用户、组与工作目录，内核按目标文件和目录权限判断能否执行或访问。权限拒绝进入右侧失败出口，不能用无限提权掩盖路径或所有权问题。运行中的进程接收停止信号后，由应用在期限内排空并退出；右侧的截止策略只描述管理器处理，不承诺强制结束仍执行清理。端口可达、进程存在和业务就绪是不同证据。

本课目标是解释“代码已经启动，为什么仍然无法访问或无法保存文件”。前置是能够启动一个 Node.js HTTP 服务，知道路径、端口和 PostgreSQL 连接的含义。所有命令仅用于自己的 Linux 学习虚拟机，Windows 用户可先在隔离虚拟机中观察，不要对现有业务进程发送信号。

## 从程序文件到运行进程

程序是磁盘上的指令，进程是操作系统为一次运行分配的执行环境。它拥有 PID、父进程、地址空间、文件描述符、环境变量和用户身份。同一份 WorkspaceHub 代码可以同时运行两个进程；它们不会自动共享内存，却可能争用同一个端口。进程退出后内存中的登录状态、任务队列和临时计数会消失，这也是生产状态需要进入数据库或外部存储的原因。

在教学目录启动一个服务后，可用下面的命令逐层观察。将示例 PID 替换为自己刚创建的进程编号。

```bash
node dist/server.js > ./sandbox-api.log 2>&1 &
api_pid=$!
ps -o pid,ppid,user,stat,etime,args -p "$api_pid"
ls -l "/proc/$api_pid/fd"
ss -lntp
```

预期看到进程身份、运行时间及监听端口。`127.0.0.1:3000` 只接受本机请求；`0.0.0.0:3000` 接受相应网络接口的连接，仍会受到防火墙、代理和访问控制限制。端口存在只说明有监听者，应再请求 `/api/health/live` 和版本接口，确认监听者就是目标程序。

## 权限来自身份与路径

Linux 常规权限按属主、属组、其他人划分读、写、执行。目录的执行权限表示可穿越目录，并不是“运行这个目录”。因此，API 即使对上传文件有写权限，也可能因父目录不可穿越而失败。服务应使用专用普通账户，应用代码可读，上传目录可写，密钥文件只允许必要身份读取。不要把 `chmod -R 777` 当成修复方案，它会掩盖身份设计错误并扩大修改范围。

```bash
mkdir -p ./sandbox-files
chmod 750 ./sandbox-files
id
ls -ld ./sandbox-files
umask
```

`umask` 会影响新文件权限，但不能替代已有文件的权限检查。容器中的 UID 与挂载目录的属主不匹配，也会产生相同的权限错误；容器拥有 root 名称并不意味着需要让业务以 root 运行。

## 退出也属于服务契约

常见的 `SIGTERM` 表示请求进程终止，`SIGKILL` 由内核强制结束，应用无法捕获它来完成清理。发布系统通常先给退出时间，再在超时后强制停止。Node.js 接收 `SIGTERM` 后应停止接收新请求，等待已有请求结束，关闭数据库连接池，最后退出。

```ts
process.on('SIGTERM', () => {
  server.close(async () => {
    await pool.end()
    process.exitCode = 0
  })
  setTimeout(() => process.exit(1), 20_000).unref()
})
```

这里假定 `server` 和 `pool` 已创建。真实项目还要防止重复执行关闭逻辑，并协调后台任务。长任务不能靠无限延长退出时间保存，应设计可重试、幂等和持久化的任务状态。

## 练习与验收

在沙盒中用普通身份运行 API，先制造一个只读上传目录，记录预期的权限错误，再只修正必要目录。创建一个耗时两秒的请求，在请求期间向自己的 API 发送 `SIGTERM`。验收时应说明 PID、监听地址、有效身份和退出码，并证明进行中的请求能结束、新请求不再被接收、数据库连接被释放。还要说明强制终止可能丢失哪些内存状态。能解释这些现象，才算掌握服务运行模型。

官方参考：[Linux 凭据](https://man7.org/linux/man-pages/man7/credentials.7.html)、[Linux 信号](https://man7.org/linux/man-pages/man7/signal.7.html)、[Node.js 进程事件](https://nodejs.org/api/process.html)。
