---
title: 一个 HTTP 请求从地址栏到页面经历了什么
description: 串联 URL、缓存、DNS、连接、TLS、服务端处理和浏览器渲染，并通过本地实验观察过程中的分支。
track: computer
stage: 08-核心原理
order: 1
date: 2026-12-07
---

# 一个 HTTP 请求从地址栏到页面经历了什么

## 先把“全过程”的范围说清楚

浏览器加载网页，是名称解析、连接管理、HTTP 交换与页面处理共同完成的工作。HTTP 请求本身是应用层的一次请求与响应，并不包含所有底层协议。学习时可以用一条常见路径串起来，但不能把它背成“每次访问必定顺序执行”的固定清单。[MDN 的 HTTP 概述](https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview)区分了 HTTP 与传输连接的职责。

例如，缓存直接命中可能不访问网络；连接复用可能省去建连和握手；重定向又可能触发另一轮请求。同一页面还会请求脚本、样式和图片，所以“加载页面”和“完成一个请求”也不是同一件事。

## 从 URL 到可用连接

浏览器解析 URL，确定协议、主机、端口、路径和查询参数。片段如 `#chapter-2` 通常由浏览器处理，不进入 HTTP 请求目标。浏览器还可能按已有策略升级到 HTTPS。检查缓存、Service Worker 等机制后，如果已有可复用的响应，就可能跳过后面的网络步骤。

确实需要联网时，主机名通常要经过名称解析。已有 DNS 缓存可直接给出答案，未命中时再由递归解析器查找。URL 使用 IP 字面量时，无须为它执行通常的 A/AAAA 名称查询；代理、浏览器安全 DNS 等配置也可能改变实际查询位置。

接下来，浏览器检查连接池。HTTP/1.1、HTTP/2 常见的 HTTPS 新连接需要 TCP 建连与 TLS 握手；HTTP/3 则使用 UDP 上的 QUIC，并整合 TLS 1.3 的握手机制。不能给所有版本都画上“三次 TCP 握手”。[RFC 9114 对 HTTP/3 连接的说明](https://www.rfc-editor.org/rfc/rfc9114.html#section-3)给出了版本差异。

```text
URL → 缓存或 Service Worker 可直接回答？ → 是：使用响应
                   ↓ 否
        名称解析 → 已有可复用连接？ → 是：发送请求
                           ↓ 否
             建立对应版本的连接与安全通道
                           ↓
             请求 → 服务端处理 → 响应 → 浏览器处理
```

## 请求怎样变成业务结果

客户端依据方法和目标组织首部、内容，然后通过所选版本的编码发送。HTTP/1.1 常见文字首部，HTTP/2、HTTP/3 使用帧与首部压缩。多个资源请求可能并行进行，也可能复用同一连接；一张图片不是必然独占一个新连接。

请求可能经过入口代理、负载均衡、应用服务和数据存储。应用检查身份与输入，执行业务，再返回状态码、首部和内容。连接成功而得到 404，表示网络已经把请求送到能回答的服务，并不意味着业务目标存在。超时也不能直接证明服务端什么都没做，写入请求是否重试需要结合业务幂等设计判断。

浏览器收到响应首部后，可以在内容仍在到达时开始处理。HTML 解析生成 DOM，CSS 参与形成样式信息，脚本可能修改页面并发起新请求，随后发生布局、绘制与合成。并非必须先完整下载所有资源，再一次性显示整个页面；不同资源与脚本的阻塞关系会影响首屏时机。

## 具体场景：缓存与跨域为什么容易看错

文章接口第二次变快，可能是内存缓存命中，也可能是连接复用，不能只凭耗时判断。缓存仍新鲜时可以直接复用；需要验证时发送 `If-None-Match`，服务端用 304 表达所存表示仍可复用。304 没有正文，浏览器把它与已有内容合并使用，页面脚本可能仍得到正常的资源表示。[MDN 的缓存指南](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)解释了条件验证。

CORS 还会改变浏览器脚本看到的结果。同源由协议、主机、端口共同确定；跨来源脚本请求满足一定条件时不预检，实际请求可能已经到达服务器，但响应不能供脚本读取。带某些方法或非许可列表首部时，浏览器可能先发 OPTIONS 预检，预检失败后不发送实际请求；预检结果本身也可能缓存。[MDN 的 CORS 指南](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS)列出了条件。因此“控制台报跨域”与“服务器没有收到任何请求”不能画等号。

## 观察实验与预期

安装 Node.js，将下列程序保存为 `http-flow.mjs`，运行 `node http-flow.mjs`。服务仅绑定回环地址。

```js
import http from 'node:http';

const etag = '"lesson-v1"';
const handler = (req, res) => {
  console.log(req.method, req.url, '客户端端口', req.socket.remotePort);
  if (req.url === '/data') {
    res.setHeader('Cache-Control', 'private, max-age=30');
    res.setHeader('ETag', etag);
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304).end();
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ lesson: 'network' }));
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(`<button id="load">读取数据</button><pre id="out"></pre>
    <script>
    document.querySelector('#load').onclick = async () => {
      const response = await fetch('/data');
      document.querySelector('#out').textContent = await response.text();
    };
    </script>`);
};
http.createServer(handler).listen(18080, '127.0.0.1');
http.createServer(handler).listen(18083, '127.0.0.1');
```

打开 `http://127.0.0.1:18080/`，在开发者工具 Network 中保持 Disable cache 未勾选。点击两次按钮，预期第二次可直接命中缓存，服务端可能只记录一次 `/data`；等待三十秒后再次点击，通常会看到条件请求与底层 304。刷新方式和浏览器策略会影响缓存现象，可用本地命令精确构造条件请求：

```powershell
curl.exe -i http://127.0.0.1:18080/data
curl.exe -i -H 'If-None-Match: "lesson-v1"' http://127.0.0.1:18080/data
```

预期分别为 200、304。程序还在回环地址的 18083 端口提供同样服务，先执行 `curl.exe -i http://127.0.0.1:18083/data` 验证它返回 200。再从当前页面控制台执行 `fetch('http://127.0.0.1:18083/data', { cache: 'no-store' })`。请求仍只到本地，但端口不同造成跨来源；由于没有 CORS 许可首部，预期服务端记录 GET，脚本读取失败。这个 GET 没有额外自定义首部，不需要为了它先发预检。完成后 Ctrl+C。

## 常见误解与自检

- DNS 耗时为零可能是缓存或连接复用，不能据此断言 DNS 不参与网页访问。
- HTTP/2 多路复用不等于所有网络阻塞消失；底层 TCP 丢包仍可能影响同连接上的多个流。
- curl 能读取响应，只说明该客户端的访问结果；curl 不执行浏览器的 CORS 读取限制。

自检：缓存命中时哪些步骤可以跳过？网络日志里的 304 与脚本得到的资源为何不矛盾？当服务端已写入订单而响应丢失时，为什么不能直接重复下单？请分别用“传输结果、HTTP 结果、业务结果”解释。

[继续学习 DNS 解析全过程](./02-DNS域名解析.md) · [计算机基础路线](../index.md)
