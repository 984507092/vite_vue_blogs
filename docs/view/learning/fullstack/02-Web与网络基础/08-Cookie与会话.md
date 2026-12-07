---
title: "Cookie与会话"
description: "理解浏览器 Cookie 传递、服务端会话与失效规则，设计可撤销的登录上下文。"
track: fullstack
stage: "02-Web与网络基础"
order: 8
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies"
  - "https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html"
  - "https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie"
---

# Cookie与会话

<MechanismDiagram id="fullstack-session-authorization" title="会话与授权：身份不等于资源权限" />

**读图：** 浏览器按 Cookie 规则携带会话标识，服务端验证签名或查询会话状态后得到可信主体，再检查这个主体能否执行目标动作。资源查询和更新同时携带归属或成员关系约束，避免先读全量数据再在页面隐藏。注销、过期与服务端撤销需要对应机制；Cookie 仍存在不意味着会话有效，已登录也不意味着能操作任意资源。

## 目标与前置

Cookie 是浏览器按规则保存并自动随请求发送的小段数据；会话是服务端关联多次请求的登录上下文。掌握 HTTP 与同源后，要能解释“浏览器为什么记得登录”，也能区分 Cookie 还在、会话有效和用户有权操作三种状态。

## 浏览器保存标识，服务端保存事实

服务端通过 Set-Cookie 响应头下发 Cookie，浏览器按域、路径、有效期和安全属性保存；后续符合条件的请求会携带 Cookie 头。常见会话模式只在 Cookie 放高熵随机会话 ID，服务端用它找到用户、过期时间和撤销状态。不要把密码或可随意篡改的用户权限放进 Cookie 当作事实。

HttpOnly 限制页面脚本直接读取 Cookie，Secure 限制经安全连接发送，SameSite 控制部分跨站携带场景。Path 用于发送匹配，不是安全隔离。站点与源也不同：SameSite 的“站”不是简单复用协议、主机、端口三元组，不能仅凭跨域就断言 Cookie 一定不发送。

## 观察自动携带

保存为 cookie-demo.mjs，用 Node.js 运行后，在浏览器打开 http://127.0.0.1:3830/set，再打开 /check。

~~~javascript
import { createServer } from "node:http";
createServer((req, res) => {
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  if (req.url === "/set") {
    res.setHeader("Set-Cookie", "lesson=seen; HttpOnly; SameSite=Lax; Path=/");
    res.end("Cookie issued. Open /check next.");
    return;
  }
  const seen = (req.headers.cookie ?? "")
    .split(";").some(part => part.trim() === "lesson=seen");
  res.end(seen ? "cookie received" : "no lesson cookie");
}).listen(3830, "127.0.0.1");
~~~

第二次预期显示 cookie received。在开发者工具存储面板可以看到 Cookie，页面 document.cookie 看不到 HttpOnly 项。此例是本机 HTTP 的机制实验，没有 Secure，没有用户认证，也没有真正会话；固定值 seen 绝不能改名成 session 就用于登录。

## 失效和撤销如何配合

浏览器 Cookie 过期只控制客户端是否继续保存与发送；服务端还应检查自身的有效期和撤销记录。用户退出时既要撤销服务端会话，也要用相同名称、路径和域范围清除 Cookie，否则可能残留。登录与权限提升后轮换会话 ID，可降低固定会话标识被利用的风险。

多实例服务共享会话时，可使用数据库或合适的共享存储，并明确过期清理机制。若使用自包含令牌，应重新分析撤销、密钥轮换和泄漏后的有效窗口，不能只比较“是否需要查询数据库”。任何承载身份的值都不应完整出现在 URL 和日志中。

HttpOnly 能降低直接读取风险，却无法让所有脚本攻击失效；恶意脚本仍可能代表用户发请求。Cookie 自动携带还引出跨站请求伪造风险，写操作应结合 SameSite、CSRF 令牌或来源验证等适合架构的措施。每次 API 操作仍要检查资源归属。

## 练习与验收

Cookie 的 Domain 属性会影响可以收到它的主机范围。没有业务需要时，不应为了方便把会话扩大到所有子域，因为任意子域的配置与信任关系也会进入风险范围。迁移域名或路径时，还要考虑旧 Cookie 的清除，避免同名不同范围造成排障混乱。

给示例增加 /clear，使用相同 Path 下发 Max-Age=0，再访问 /check。画出登录、后续请求、退出的三步序列，分别标记浏览器与服务端改变的状态。验收时解释为什么 Cookie 存在不证明登录有效，以及关闭一个标签页为什么不等于服务端注销。

## 官方参考

[Cookie 指南](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies) 说明传递规则；[OWASP 会话管理](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) 介绍安全生命周期。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
