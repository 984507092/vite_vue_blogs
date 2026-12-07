---
title: "HTTP请求响应"
description: "读懂方法、路径、请求头、状态码与消息体，设计可以被客户端正确处理的接口。"
track: fullstack
stage: "02-Web与网络基础"
order: 4
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview"
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status"
  - "https://nodejs.org/api/http.html"
---

# HTTP请求响应

<MechanismDiagram id="fullstack-request-authority" title="客户端与服务端：反馈不等于可信事实" />

**读图：** 从用户操作开始，浏览器校验用于及时反馈，随后发送方法、路径、头与请求体。服务端必须独立解析输入、确认身份和资源权限，再执行业务并等待必要持久化结果，最后返回真实状态码与允许公开的内容。界面收到成功才更新确认状态，失败则保留可恢复输入。箭头是一次请求及响应的依赖，隐藏按钮或拿到 JSON 都不能证明授权与提交成功，超时也不能断言没有写入。

<MechanismDiagram id="fullstack-http-route-response" title="HTTP处理：一次请求只有一个响应出口" />

**读图：** HTTP 服务先从本次请求取得方法、URL 与受控上下文，公共包装器记录标识和完成事件，路由再选择对应业务处理。匹配成功后仍要执行输入校验、身份和业务规则，未匹配则走明确的404出口。响应一旦开始写入，后续错误不能任意再修改状态码；应使用完成标记、统一边界和清理逻辑避免重复发送。

## 目标与前置

HTTP（超文本传输协议）定义客户端与服务端如何交换请求和响应。知道 URL 和连接后，要学会从网络面板判断“请求到了哪里、服务端如何回答”，而不是只看页面有没有报错。准备 Node.js 与 PowerShell，以下示例只访问本机。

## 一条消息包含什么

请求包含方法、目标资源、请求头和可选消息体。GET 通常读取资源，POST 常用于创建或执行操作，PUT 通常替换资源，PATCH 表达局部修改，DELETE 删除资源。方法提供通用语义，具体业务仍由接口契约定义。GET 是安全方法，调用者不应预期它改变业务状态；幂等则表示重复执行的预期效果相同，两者不是同义词。

响应包含状态码、响应头和可选消息体。200 表示成功，201 表示创建，204 没有内容，400 是请求有问题，401 需要有效认证，403 无权访问，404 未找到，500 表示服务端内部失败。不能所有情况都返回 200 再只在 JSON 里放错误，否则缓存、监控和通用客户端难以理解结果。

Content-Type 说明消息体格式，Accept 表达客户端愿意接收的格式。JSON 是数据格式，不能只因为消息体长得像 JSON 就忽略媒体类型。HTTP 无状态表示协议不会自动关联连续请求，登录上下文需要 Cookie、令牌或其他机制。

## 查看一条创建响应

保存为 http-demo.mjs，执行 node http-demo.mjs：

~~~javascript
import { createServer } from "node:http";
createServer((req, res) => {
  if (req.method === "POST" && req.url === "/tasks") {
    res.writeHead(201, {
      "Content-Type": "application/json; charset=utf-8",
      "Location": "/tasks/t1",
    });
    res.end(JSON.stringify({ id: "t1", title: "Read HTTP" }));
    return;
  }
  res.writeHead(404);
  res.end();
}).listen(3820, "127.0.0.1");
~~~

在第二个 PowerShell 窗口执行：

~~~powershell
curl.exe -i -X POST http://127.0.0.1:3820/tasks
~~~

预期可见 201、Location 和 JSON 任务对象；Location 表达新资源位置。示例固定返回一条演示任务，没有解析请求体，也没有真正保存数据，因此不是完整创建接口。HTTP 报文行格式会随协议版本变化，本例用于理解共同语义，不要求把所有网络流量都当成可读文本。

## 失败与重试需要明确规则

浏览器 fetch 在收到 404 或 500 时通常仍正常解析为 Response；只有网络等异常才拒绝 Promise，因此客户端需要检查状态。204 不能无条件调用 json。一个请求也可能被取消，服务端仍已写入，创建操作重试应使用幂等键等业务约定。

缓存由方法、状态、请求头和响应头共同影响。用户私有任务列表不能只凭 URL 缓存在所有人共享的位置。协议层成功也不表示业务流程完成：异步创建作业可以返回 202，让客户端继续查询状态，但应提供可追踪的任务标识。

## 练习与验收

请求头名字通常不区分大小写，业务字段名却由 JSON 契约确定。客户端还应保留请求关联编号，方便服务端定位同一次失败。重定向会改变最终访问地址，有时也影响方法和凭证，因此排查时同时记录最初 URL 和最终 URL。

为演示服务增加 GET /tasks/t1，返回 200；未知任务返回 404。列出读取、创建、无权限、服务器异常的状态与客户端动作。验收时同时保存状态码、媒体类型和消息体，解释为什么“能解析 JSON”不等于请求成功。

## 官方参考

[HTTP 概览](https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview) 介绍消息；[状态码](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status) 定义结果语义。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
