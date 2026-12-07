---
title: "同源策略与CORS"
description: "理解源、浏览器访问限制与预检，区分跨域可读性、身份认证和资源权限。"
track: fullstack
stage: "02-Web与网络基础"
order: 7
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy"
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS"
---

# 同源策略与CORS

<MechanismDiagram id="fullstack-cors-preflight" title="CORS：预检与响应可读性" />

**读图：** 跨源脚本请求若满足预检条件，浏览器先发送 OPTIONS，检查服务端允许的源、方法、请求头及凭证政策；通过后才发送实际请求。某些无需预检的请求可以先到达服务器，响应却仍被浏览器拒绝交给脚本。服务端必须独立认证和授权，CORS 不能阻止非浏览器客户端访问，也不是 CSRF 的完整防线。

## 目标与前置

源由协议、主机和端口组成。同源策略是浏览器限制不同源脚本互相读取数据的一组规则；CORS（跨源资源共享）让服务端声明哪些源可以读取响应。先理解 HTTP 头，再学习跨域，才能知道错误到底该由浏览器、代理还是 API 配置解决。

## 不是所有跨域请求都被阻止发送

`http://localhost:3900` 和 `http://localhost:3901` 端口不同，因此不同源；localhost 与 127.0.0.1 主机不同，也不是同源。路径不同不影响同源判断。浏览器允许许多跨源资源加载，但脚本读取响应要满足对应规则。

符合条件的简单请求可能直接发出，随后因缺少许可头而无法被 JavaScript 读取；某些请求先发送 OPTIONS 预检，询问方法和请求头是否允许，再决定发送实际请求。例如自定义 Authorization 头通常触发预检。因而“控制台报 CORS”不等于服务端从未执行操作。

## 用一组头观察预检

以下是 Node.js HTTP 服务片段，需要放在 createServer 的请求回调开头；它不包含完整业务和认证。假设前端实际在 `http://localhost:3900` 打开，API 监听 3901。

~~~javascript
const allowedOrigin = "http://localhost:3900";
if (req.headers.origin === allowedOrigin) {
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Vary", "Origin");
}
if (req.method === "OPTIONS") {
  res.setHeader("Access-Control-Allow-Methods", "GET, POST");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.writeHead(204);
  res.end();
  return;
}
~~~

在已经接入此片段的本地服务上，PowerShell 可发送模拟预检：

~~~powershell
curl.exe -i -X OPTIONS http://localhost:3901/tasks -H "Origin: http://localhost:3900" -H "Access-Control-Request-Method: POST" -H "Access-Control-Request-Headers: content-type"
~~~

应看见 204 和匹配的许可头；把 Origin 改成其他地址时，不应出现允许读取的源。curl 只展示响应，不执行浏览器的 CORS 限制，因此 curl 成功不证明页面可读；最终需要在真实前端页面的网络面板验证预检与实际请求。

## 凭证、权限和缓存分别处理

跨源发送 Cookie 通常还需要客户端 credentials: "include"，服务端明确允许凭证，并返回具体源；带凭证时不能用星号作为允许源。Cookie 的 SameSite 和第三方 Cookie 策略仍独立起作用，CORS 许可不会覆盖它们。

不要把收到的 Origin 原样无条件回显，这等于允许任意站点读取。按源动态响应时要考虑 Vary: Origin，避免共享缓存把一个来源的许可错误复用给其他来源。开发代理可以让浏览器看到同源路径，但生产代理仍须正确配置。

CORS 是浏览器读取响应的规则，不是服务端身份认证。脚本工具可以伪造 Origin 或不发送它，因此任务归属和成员权限必须由 API 验证。防止跨站请求伪造也需要独立措施，特别是依赖浏览器自动携带 Cookie 的写操作。

## 练习与验收

错误响应也需要正确的 CORS 头。若成功时允许读取，异常处理却漏掉许可，前端可能只能看见跨域失败而无法读到原本的 401 或 500。应让许可处理覆盖整个响应生命周期，同时确保不允许的来源永远拿不到凭证响应的读取权限。

列出四个 URL，分别只改变路径、端口、主机和协议，判断是否同源。在本地前端发送带 JSON 的 POST，记录 OPTIONS 和真实请求。验收时能区分预检拒绝、响应不可读、401 认证失败，以及 403 授权拒绝。

## 官方参考

[同源策略](https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy) 定义源；[CORS 指南](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) 解释预检与凭证。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
