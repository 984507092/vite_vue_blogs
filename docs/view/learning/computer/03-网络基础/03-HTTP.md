---
title: HTTP：请求、响应与资源语义
description: 从方法、状态码和首部理解 HTTP，并分清缓存、会话、连接与浏览器跨域限制。
track: computer
stage: 03-网络基础
order: 3
date: 2026-12-07
---

# HTTP：请求、响应与资源语义

## HTTP 是应用双方的约定

HTTP 是应用层协议，规定客户端如何请求资源，服务端如何表达处理结果。资源可以是文章、图片或订单，传输的内容则是资源的一种表示，例如 HTML、JSON、图片字节。HTTP 不规定数据库怎样查询，也不会把“收到请求”自动等同于“业务成功”。[MDN 的 HTTP 概述](https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview)介绍了请求、响应与代理的关系。

一次请求通常包含方法、目标、首部和可选内容。响应包含状态码、首部和可选内容。下面是 HTTP/1.1 的文字形式，用空行分隔首部与内容；HTTP/2 和 HTTP/3 在网络上采用不同的帧编码，不能按这几行文本直接寻找完整报文。

```text
GET /notes?tag=network HTTP/1.1
Host: localhost:18080
Accept: application/json

HTTP/1.1 200 OK
Content-Type: application/json

{"items":[]}
```

## 方法与状态码怎样配合

GET 表达读取资源；POST 常用于提交处理；PUT 常用于替换目标资源的状态；DELETE 表达删除。方法的含义是协议契约，服务端代码仍需正确实现。幂等指重复相同请求的预期效果与执行一次相同，不表示响应内容或状态码每次完全一样，也不表示任何请求都能无条件重试。[RFC 9110 的方法语义](https://www.rfc-editor.org/rfc/rfc9110.html#section-9)给出了详细定义。

状态码描述 HTTP 层结果：200 表示成功，201 表示创建，400 表示请求有问题，401 通常需要认证，403 表示拒绝访问，404 表示找不到目标，500 表示服务端错误。应用可以在响应内容中补充错误编号和说明，但如果所有失败都返回 200，通用客户端、监控和缓存就很难按 HTTP 语义判断。

## 具体场景：文章页面为什么有时很快

首次打开文章需要取得 HTML，再请求脚本、样式和图片。后续访问时，缓存可能直接复用仍然新鲜的响应；需要验证时，客户端可以携带 ETag 对应的 `If-None-Match`，服务端返回 304 后复用已有内容。`no-cache` 允许保存，但再次复用前需要验证；`no-store` 要求不要存储，两者不是同义词。[MDN 的 HTTP 缓存说明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Caching)解释了这些区别。

HTTP 的无状态性也不意味着网站无法登录。Cookie、令牌和服务端会话可以让请求关联到用户；协议本身不会仅凭“还是这条连接”就自动认定是同一账号。连接复用与用户会话是两个维度。

HTTP/1.1 通常可以复用 TCP 连接，HTTP/2 在连接上复用多个流，HTTP/3 则运行在 QUIC 上，底层使用 UDP。因此“每次 HTTP 都重新 TCP 握手”和“HTTP 永远使用 TCP”都不成立。[RFC 9114](https://www.rfc-editor.org/rfc/rfc9114.html#section-1)描述了 HTTP/3 的传输方式。

## 观察实验与预期

安装 Node.js 后保存为 `http-local.mjs`，运行 `node http-local.mjs`。

```js
import http from 'node:http';

http.createServer((req, res) => {
  console.log(req.method, req.url);
  res.statusCode = req.url === '/missing' ? 404 : 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify({ status: res.statusCode }));
}).listen(18080, '127.0.0.1');
```

另开终端，只向本机执行以下命令。Windows 使用 `curl.exe`，其他系统可用 `curl`。

```powershell
curl.exe -i http://127.0.0.1:18080/
curl.exe -i http://127.0.0.1:18080/missing
```

预期分别看到 200、404，且两个响应都包含 JSON 和 `Cache-Control: no-store`。服务端日志能证明请求到达应用；它与浏览器能否让脚本读取响应不是同一件事。完成后在服务终端按 Ctrl+C。

## 常见误解

- CORS 是浏览器对跨来源脚本访问的约束，不是 TCP 不通。部分请求会先预检，部分请求会直接发送，然后因响应缺少许可首部而无法供脚本读取。
- 状态码成功不代表数据一定符合业务预期；客户端仍需校验响应结构。
- HTTP 缓存与 DNS 缓存保存不同对象，清理一个并不等于清理另一个。

## 自检问题

1. `DELETE` 第一次返回 204、第二次返回 404，是否一定违反幂等性？
2. 304 为什么需要客户端已有可复用的响应内容？
3. 网页已登录且复用了连接，其他请求还需要携带身份信息吗？

[继续学习 HTTPS](./04-HTTPS.md) · [计算机基础路线](../index.md)
