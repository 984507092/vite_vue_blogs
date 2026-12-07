---
title: "DNS解析"
description: "理解域名、记录、递归解析与缓存，用系统工具追踪域名到地址的转换。"
track: fullstack
stage: "02-Web与网络基础"
order: 2
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Glossary/DNS"
  - "https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname"
---

# DNS解析

<MechanismDiagram id="fullstack-dns-resolution" title="DNS：递归解析与分层缓存" />

**读图：** 应用通常先询问本机解析服务，递归解析器若已有有效缓存就回答。未命中时，递归解析器沿根、顶级域和权威服务器的委派关系定位记录，再把结果与 TTL 返回。A、AAAA、CNAME 的意义不同；解析成功只提供后续连接所需信息，不能证明端口可达或应用健康。记录变更也不会主动清空每一层已有缓存。

## 目标与前置

DNS（域名系统）把可读域名关联到 IP 地址等资源记录。已经知道 URL 与服务端后，本篇要区分域名解析、建立连接和应用处理三个环节，并在 Windows 上用 Resolve-DnsName 观察真实记录。需要可访问互联网的环境，返回地址可能随时间和地区变化。

## DNS 不是“查一张固定表”

域名从右向左分层，解析器可能先询问根、顶级域，再找到负责目标域的权威服务器。用户通常把请求交给递归解析器，由它继续查询并返回结果；浏览器和操作系统还可能有自己的缓存。并非每次访问都重新走完整链路。

A 记录保存 IPv4 地址，AAAA 保存 IPv6 地址，CNAME 把名字指向另一个名字，MX 用于邮件，TXT 常保存验证或策略文本。一个域名可以有多个地址，用于多节点部署和流量分配。DNS 返回地址后，客户端还要选择可用地址、连接端口，再进行 TLS 和 HTTP；解析成功不代表网站可用。

TTL 是记录建议缓存的秒数。改动记录后，不同用户可能在旧缓存过期前继续访问原地址；所谓“DNS 传播”常包含这种缓存差异。降低 TTL 需要提前规划，修改当下才降低，不能让已经缓存的旧高 TTL 立即消失。

## 用系统命令观察记录

以下为 Windows PowerShell 命令，不会修改系统 DNS 设置：

~~~powershell
Resolve-DnsName -Name example.com -Type A
Resolve-DnsName -Name example.com -Type AAAA
Resolve-DnsName -Name example.com -Type SOA
~~~

A 与 AAAA 查询通常显示地址、记录类型和 TTL；具体值以执行时结果为准。SOA（起始授权）记录描述区域的管理信息。某种类型没有记录不等于域名完全不存在；例如只配置 IPv4 的域名可能没有 AAAA。

如果出现超时或无法解析，先区分网络中断、递归解析器故障、名称拼错和记录本身缺失。不存在域名可能返回 NXDOMAIN；连接拒绝则发生在地址解析之后，是另一个层次。浏览器提示“服务器找不到”时，应先保留具体错误码，不能直接认定后端代码故障。

## 部署时怎样安排域名

WorkspaceHub 可以把站点放在 app.example.test，API 放在 api.example.test；这便于分别部署，却也增加证书、跨域和 Cookie 范围的配置。使用同一域名下 /api 路径代理可以减少浏览器跨域配置，但需要网关承担路由职责。DNS 只负责名字到资源记录，不会自动把 /api 路径转发给应用。

不要给未运行 IPv6 服务的节点发布错误 AAAA，否则部分客户端可能优先选择不可用地址。DNS 缓存、代理缓存和浏览器 HTTP 缓存也不同，清理其中一个不能保证其他缓存消失。排障记录应包含查询时间、记录类型、所用解析器与实际连接目标。

DNS 还参与邮件和域名所有权验证，因此不要因为网站正常就随意删除陌生 TXT、MX 记录。生产变更应保留旧记录和回退信息；学习实验可以只做查询，不必购买域名。

## 练习与验收

选择一个你能公开访问的官方域名，记录 A、AAAA 和 TTL；隔一段时间再次查询并解释变化。画出“输入 URL—解析地址—连接端口—发送 HTTP”的顺序。验收时说明 CNAME 为什么不是 HTTP 重定向，以及为什么 DNS 正常仍可能收到 502。

## 官方参考

[MDN DNS](https://developer.mozilla.org/en-US/docs/Glossary/DNS) 解释命名系统；[Resolve-DnsName](https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname) 说明查询参数。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
