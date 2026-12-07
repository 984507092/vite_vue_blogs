---
title: "HTTPS与TLS"
description: "理解 TLS 的加密、完整性和服务端身份验证，识别证书、代理与混合内容问题。"
track: fullstack
stage: "02-Web与网络基础"
order: 5
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security"
  - "https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content"
---

# HTTPS与TLS

<MechanismDiagram id="fullstack-tls-boundary" title="TLS：握手验证与加密终止边界" />

**读图：** 客户端发起握手，服务端提供认证与密钥协商所需信息。客户端必须验证证书链、主机名和有效性，双方建立会话密钥后保护应用数据。若 TLS 在反向代理终止，浏览器到代理这一段受保护，代理到 API 的传输需要单独配置和评估。TLS 可以保护通道，不能替代应用对用户、资源和输入的判断。

## 目标与前置

HTTPS 是通过安全传输保护的 HTTP。TLS（传输层安全协议）负责在通信两端建立受保护通道。已经理解 HTTP 和连接后，本篇用浏览器观察公开站点的连接安全信息，弄清证书验证保护什么，以及为什么服务启用了 HTTPS 仍可能有应用漏洞。

## TLS 提供三类保证

加密降低链路观察者直接读取正文的能力；完整性校验帮助发现传输数据被篡改；证书验证让客户端确认对端是否有资格代表目标域名。握手阶段协商协议参数、验证证书并建立会话密钥，之后用适合大量数据的对称加密保护流量。不能把整个过程理解为“所有正文用证书公钥直接加密”。

证书把域名身份与公钥关联，通过受信任的证书链验证。客户端还检查域名匹配、有效期等条件。给 example.com 签发的证书，不一定适用于任意子域，更不能用于随意的 IP 地址。系统时钟错误会造成有效期验证失败，代理或本地信任配置也会影响判断。

HTTPS 无法保证服务端业务可信、没有恶意代码或一定有正确权限。浏览器锁形标识说明连接条件，不是对站点商业信誉的认证。TLS 也不隐藏所有网络元数据，例如通信目标和流量大小仍可能被观察。

## 实际观察一次连接

在浏览器打开 https://example.com，通过地址栏的站点信息或开发者工具中的安全面板查看：

1. 当前文档使用 HTTPS，证书覆盖访问域名，证书链没有验证错误。
2. 网络面板选择文档请求，记录最终 URL、状态和实际协议。
3. 查看页面是否请求了 HTTP 子资源，以及浏览器是否阻止它们。

也可在 Windows PowerShell 执行以下只读命令：

~~~powershell
curl.exe -I https://example.com
~~~

预期获得一组 HTTP 响应头；具体状态、代理头和协议版本取决于网络环境。该命令的成功意味着当前 curl 的信任环境接受连接，不证明浏览器使用完全相同的证书库。如果失败，应保存错误文本，先检查域名、系统时间和证书链；不要用关闭证书验证把问题掩盖。

## 从代理到应用的保护边界

部署常在反向代理终止 TLS，再转发给内网应用。外部链路受保护，不表示代理到应用也自动加密；是否需要再次 TLS 取决于网络边界和威胁模型。应用读取“原始协议”和客户端地址时，只能信任受控代理提供的转发头，否则攻击者可能伪造。

HTTPS 页面加载 HTTP 脚本、图片或 API 会涉及混合内容，浏览器可能升级或阻止。接口域名、静态资源和 WebSocket 地址都应统一检查。HSTS 让浏览器在后续访问时强制使用 HTTPS，但上线前应确认目标域和子域都能长期支持，策略不能代替证书续期和到期监控。

WorkspaceHub 的会话 Cookie 通常需要 Secure 属性以限制在安全连接发送；本地 HTTP 演示与生产配置应分别说明。生产排障时先判断 TLS 握手是否成功，再判断 HTTP 状态，避免把证书错误误归为 500。

## 练习与验收

分别记录站点证书中的域名范围、有效期和一条 HTTPS 请求。画出浏览器、反向代理、Node 应用之间的保护区间。验收时解释证书验证失败为什么应修复信任链，以及 HTTPS 为什么不能替代用户授权。

## 官方参考

[TLS](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Transport_Layer_Security) 解释安全保证；[混合内容](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Mixed_content) 解释子资源限制。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
