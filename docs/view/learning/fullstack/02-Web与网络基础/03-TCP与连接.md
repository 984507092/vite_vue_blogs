---
title: "TCP与连接"
description: "理解可靠字节流、握手、重传、超时与连接复用，并观察本地 TCP 通信。"
track: fullstack
stage: "02-Web与网络基础"
order: 3
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Glossary/TCP"
  - "https://nodejs.org/api/net.html"
---

# TCP与连接

<MechanismDiagram id="fullstack-tcp-connection" title="TCP 连接：握手、字节流与失败位置" />

**读图：** 服务先在目标地址端口监听，客户端的 SYN 与服务端的 SYN-ACK、客户端的 ACK 建立双方连接状态。之后 TCP 提供有序字节流，应用仍需自己识别完整消息；结束一个写方向也不等于撤销已发数据。右列表示建立或传输中的拒绝、超时与重置，需要结合所在阶段排查。握手完成只证明连接建立，不能证明 TLS、HTTP、身份或任务提交成功，也不能从网络超时推断业务没有执行。

<MechanismDiagram id="backend-tcp-framing" title="TCP 分帧：一次 data 不是一条完整消息" />

**读图：** 实线是应用解析状态：任意网络块进入受限缓冲，先判断帧头是否完整，再校验声明长度，最后只取一份完整正文解码。剩余字节回到解析器，因此一块可包含多帧，一帧也可跨多块。右列是长度超限、坏格式或连接中断的失败出口；上限必须在继续分配之前检查，不能相信声明长度后直接申请巨大缓冲。

## 目标与前置

TCP（传输控制协议）为应用提供面向连接的可靠字节流。知道客户端与服务端以后，本篇用本地 socket，即应用访问网络连接的接口，观察建立连接、传输和关闭。准备 Node.js，不需要外部网络。

## 可靠字节流怎样工作

建立连接通常经过 SYN、SYN-ACK、ACK 三次握手，用于同步双方连接状态与初始序列信息。传输中，序列号和确认机制帮助发现丢失或乱序数据，重传补回缺失部分；流量控制避免接收方被压垮，拥塞控制尝试适应网络容量。可靠并不表示永远成功，连接可能超时、中断或被对方重置。

“字节流”意味着 TCP 不保留应用消息边界。发送方连续 write 两次，接收方可能一次读到，也可能分多次读到。应用要自己定义边界，例如固定长度、长度前缀，或换行分隔。HTTP/1.1 在 TCP 之上定义消息语法；HTTP/2 使用帧复用多个流；HTTP/3 则基于 QUIC，不应把所有 HTTP 都理解为走 TCP。

## 观察本地连接

保存为 tcp-demo.mjs，使用 Node.js 运行。端口 3810 应保持空闲。

~~~javascript
import net from "node:net";
const server = net.createServer(socket => {
  socket.end("pong\n");
});
server.listen(3810, "127.0.0.1", () => {
  const client = net.createConnection({ host: "127.0.0.1", port: 3810 });
  let response = "";
  client.setEncoding("utf8");
  client.on("data", chunk => { response += chunk; });
  client.on("end", () => {
    console.log(response.trim());
    server.close();
  });
  client.on("error", error => {
    console.error(error.code);
    server.close();
  });
});
~~~

预期最终打印 pong，然后程序正常退出。代码先累计 data 片段，再在结束事件处理完整结果，没有假设一次 data 就是完整消息。socket.end 同时表达发送完数据并结束本方向写入；连接关闭有自己的状态过程，不等于抹掉已经发出的数据。

## 连接成本影响架构

新连接需要握手，HTTPS 还要 TLS 协商，频繁建立短连接会增加延迟和资源开销。连接池与长连接复用能够节省成本，但空闲连接也占资源，需要超时和容量限制。代理、应用和客户端的超时不协调时，可能出现客户端已经放弃，服务端还在继续处理的情况。

“客户端超时”只说明客户端没有在期限内拿到结果，不证明服务端没有执行写入。创建任务或扣减库存重试时，需要业务幂等设计，不能根据网络错误直接重新执行任意写操作。TCP 重传解决网络字节可靠性，业务幂等解决重复操作，二者处于不同层面。

对于慢请求，要分解 DNS、连接、TLS、排队和应用处理时间。单看接口总耗时无法判断是带宽、握手还是数据库问题。高并发时还要考虑文件描述符、连接队列和对端容量，增加线程不一定提高吞吐量。

## 练习与验收

端口还能帮助定位故障。连接拒绝常表示目标地址可达但端口没有监听，超时可能涉及路由、防火墙或服务过载；两者都不能只凭错误名字确定唯一原因。先在服务所在机器访问回环地址，再从客户端访问实际目标，有助于缩小问题边界。

让服务分两次发送文本，客户端继续累计后再输出，确认不依赖 data 次数。给客户端增加超时并主动销毁连接。验收时说明为什么一次 write 不等于一次 data，以及为什么收到超时不能断言任务创建失败。

## 官方参考

[TCP 术语](https://developer.mozilla.org/en-US/docs/Glossary/TCP) 说明传输角色；[Node net](https://nodejs.org/api/net.html) 定义连接、数据事件与关闭操作。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
