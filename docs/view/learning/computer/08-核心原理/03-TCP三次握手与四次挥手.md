---
title: TCP 为什么需要三次握手：建立、半关闭与四次挥手
description: 用序列号和状态变化解释三次握手、旧连接隔离、半关闭、关闭报文合并与 TIME_WAIT。
track: computer
stage: 08-核心原理
order: 3
date: 2026-12-07
---

# TCP 为什么需要三次握手：建立、半关闭与四次挥手

## 建立的对象是两个方向的序列空间

TCP 连接是双向字节流。两个端点各有自己的发送序列号、接收进度和连接状态，建立连接时要把这些状态同步起来。仅用“互相确认能收能发”解释三次握手，无法说明为什么要携带序列号，也无法解释延迟到达的旧 SYN。[RFC 9293 的连接建立说明](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.5)把避免旧的重复连接请求造成混淆列为三次握手的主要原因。

初始序列号不是每次固定从零开始。连接的地址与端口组合以后可能复用，网络里还可能残留上一次连接的报文；序列空间、确认与状态检查帮助区分当前连接和历史数据。它们与 TIME_WAIT、序列号选择等机制共同作用，不能简化成“握手一次就能排除所有旧包”。

## 三次握手逐步确认什么

假设 A 主动连接，初始序列号为 1000；B 监听，初始序列号为 7000。忽略扩展和握手携带数据，常见过程如下。

```text
A                                              B
CLOSED                                         LISTEN
SYN, seq=1000                         →        SYN-RECEIVED
SYN-SENT                 ← SYN+ACK, seq=7000, ack=1001
ACK, seq=1001, ack=7001                →        ESTABLISHED
ESTABLISHED
```

第一次发送 SYN，A 提出自己的序列起点，进入 SYN-SENT。第二次 B 确认 A 的 SYN，同时提出自己的起点。第三次 A 确认 B 的 SYN，B 据此完成常见建立过程。SYN 各占一个序列号，所以两个确认分别是 1001 和 7001。之后 A 发送三个字节，若无缺口，B 的累计确认会前进到 1004。[RFC 9293 的序列号定义](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.4)规定了数据与控制标志的编号。

如果 B 只收到一个延迟很久的旧 SYN，就直接进入已建立状态，可能为一个实际上不存在的当前连接继续工作。等待对自己新序列号的确认，结合对端当前状态与复位处理，可以识别这类混淆。第二次的 SYN 与 ACK 也可以分开发送，常见实现把它们合并，形成教材中的三次。

最后一个 ACK 丢失也不要求增加固定的“第四次握手”。B 可以重传 SYN+ACK；A 再次确认，或者后续满足条件的数据报文携带确认，使 B 的状态继续推进。并不是每个 ACK 都需要另一个 ACK，否则确认链将永无止境。同时打开等情况也存在，三行示意不是全部状态机。

## 为什么关闭要分两个方向

FIN 表示“我在这个方向没有更多数据要发”，不表示“你也必须立刻停止发送”。A 完成请求后先关闭发送方向，B 仍可以处理并返回剩余结果；这就是半关闭。接收 API 通常在已缓冲数据读完后报告 EOF，应用据此知道对端结束发送。

下面假定关闭过程中没有额外数据，A 的下一发送序列号为 u，B 为 v。

```text
A                                              B
FIN+ACK, seq=u, ack=v                  →        CLOSE-WAIT
FIN-WAIT-1               ← ACK, seq=v, ack=u+1
FIN-WAIT-2                    B 仍可以发送剩余数据
                         ← FIN+ACK, seq=v, ack=u+1
ACK, seq=u+1, ack=v+1                  →        CLOSED
TIME_WAIT → 等待结束 → CLOSED
```

B 先确认 FIN，等本地应用也决定结束发送，再发自己的 FIN，于是常见图有四次报文。如果 B 已无内容可发，确认与 FIN 可以合并，实际可能只有三个报文；同时关闭又会走其他状态。因此，正确记忆的是两个方向分别结束与确认，而不是必须数满四个包。[RFC 9293 的关闭定义](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.6)明确允许关闭后继续接收。

## TIME_WAIT 在等待什么

在上述正常主动关闭路径中，A 发送最后 ACK 并进入 TIME_WAIT。若最后 ACK 丢失，B 可能重传 FIN，A 仍有状态可以再次确认。等待还给旧连接的延迟报文留下消退时间，降低它们干扰后续连接的机会。规范模型使用 2×MSL，MSL 是最大报文生存期；不能把某个系统观察到的秒数当作所有系统的固定值。

TIME_WAIT 通常在主动关闭的一方，而不是永远在客户端或服务端；同时关闭时双方都可能进入 TIME_WAIT。CLOSE_WAIT 则通常表示已收到对端 FIN，本地应用尚未结束自己的发送方向。两种状态不能混为“同一种连接泄漏”。[RFC 9293 的 TCP 状态定义](https://www.rfc-editor.org/rfc/rfc9293.html#section-3.3.2)说明了各自含义。

## 具体场景与本地观察实验

假设 A 发完一段请求就调用 `end`，B 十五秒后才返回尾部结果。安装 Node.js，保存为 `tcp-close.mjs`，运行 `node tcp-close.mjs`；所有流量仅在本机回环地址。

```js
import net from 'node:net';

const server = net.createServer({ allowHalfOpen: true }, socket => {
  socket.on('data', bytes => console.log('服务端收到：', bytes.toString()));
  socket.on('end', () => {
    console.log('服务端读到 EOF，十五秒后仍会发送 tail');
    setTimeout(() => socket.end('tail'), 15000);
  });
});
server.listen(18081, '127.0.0.1', () => {
  const client = net.connect(18081, '127.0.0.1', () => client.end('hello'));
  client.on('data', bytes => console.log('客户端收到：', bytes.toString()));
  client.on('end', () => console.log('客户端也读到 EOF'));
  client.on('close', () => server.close());
});
```

预期服务端先收到 `hello`，再读到 EOF；十五秒后客户端仍能收到 `tail`。这直接说明客户端结束发送后仍可接收。在这十五秒里，可以于 Windows 的另一个 PowerShell 窗口观察：

```powershell
Get-NetTCPConnection |
  Where-Object { $_.LocalPort -eq 18081 -or $_.RemotePort -eq 18081 } |
  Select-Object State, LocalAddress, LocalPort, RemotePort
```

常见现象是服务端已连接套接字处于 CloseWait，客户端处于 FinWait2；结束后客户端一侧可能看到 TimeWait。观察时机、系统策略和权限会影响显示，监听套接字自身仍可能显示 Listen。若已经安装本机回环抓包支持，可以只抓该接口并用 `tcp.port == 18081` 过滤，观察 SYN、FIN 与确认号；工具默认相对序列号可能把起点显示为 0 或 1。

## 常见误解与自检

- 正常 FIN 关闭与异常 RST 终止不同，看到断开不能自动认定缓存中的业务内容全部交付。
- TCP 确认属于传输层，不能证明应用已经读完或持久化数据。
- TIME_WAIT 数量多需要结合连接频率和资源压力分析，单凭有这个状态不能判定程序错误。

自检：为什么 SYN 和 FIN 的确认号都加一？如果服务端先主动关闭，TIME_WAIT 通常在哪边？第二次关闭报文为何可以与第三次合并？请用本地半关闭实验解释“没有更多内容发送”和“不能再接收”的区别。

[回看 HTTP 请求全过程](./01-HTTP请求全过程.md) · [DNS 解析全过程](./02-DNS域名解析.md) · [计算机基础路线](../index.md)
