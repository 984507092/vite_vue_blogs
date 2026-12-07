---
title: HTTPS：经过认证的加密 HTTP
description: 理解 HTTPS 的机密性、完整性与服务端认证，并用本地证书观察信任校验。
track: computer
stage: 03-网络基础
order: 4
date: 2026-12-07
---

# HTTPS：经过认证的加密 HTTP

## HTTPS 保护哪一段通信

HTTPS 是使用安全传输机制的 HTTP。在常见 HTTP/1.1、HTTP/2 连接中，HTTP 数据由 TLS 保护后经 TCP 传输；HTTP/3 则由 QUIC 结合 TLS 1.3 提供安全传输，底层使用 UDP。HTTP 方法和状态码仍然存在，只是网络中的应用内容受到加密保护。[MDN 的 HTTPS 定义](https://developer.mozilla.org/en-US/docs/Glossary/HTTPS)与 [RFC 9114](https://www.rfc-editor.org/rfc/rfc9114.html#section-2)分别说明了安全通信与 HTTP/3 的关系。

TLS 主要提供机密性、完整性与身份认证：旁观者难以读出内容，传输中的修改可以被发现，客户端能校验服务端是否有权代表目标域名。它不保证服务器保存数据的方式安全，也不会阻止用户把密码主动交给一个合法持有自己域名证书的钓鱼网站。

## 从连接到加密请求

客户端先确定目标地址，再与服务端协商协议参数和密钥，并验证服务端身份。以常见的 TLS 1.3 证书握手为例，双方通过临时密钥交换材料派生会话密钥，证书与签名参与身份认证，随后以对称加密保护 HTTP 数据。不是“客户端用证书里的 RSA 公钥加密此后所有通信”；TLS 1.3 已移除 RSA 密钥传输。[RFC 8446 的主要变化](https://www.rfc-editor.org/rfc/rfc8446.html#section-1.2)明确了这一点。

```text
目标主机与连接 → TLS 协商、证书验证、派生密钥
              → 加密 HTTP 请求 → 加密 HTTP 响应
```

浏览器验证证书时，需要检查信任链、有效期以及证书允许的主机名等条件。证书签名正确并不等于它适用于当前域名；证书过期、主机名不符或缺少受信任的签发链，都可能导致连接失败。证书认证通常针对服务端，用户登录身份仍由应用自己的认证流程处理。[MDN 的 TLS 服务端认证说明](https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security#server_authentication)介绍了密钥与域名的绑定。

## 具体场景：代理后的 HTTPS

一个网站可能在入口代理终止 TLS，再把请求转给后端。用户浏览器到入口受到 HTTPS 保护，不代表入口到后端也自动加密；后面一段需要单独配置与判断。浏览器也需要检查子资源，HTTPS 页面引用 HTTP 脚本、图片等会形成混合内容，实际阻止或升级规则取决于资源类型和浏览器。

HTTPS 也不等于隐藏全部网络元数据。对端 IP、连接时机与流量大小通常仍可见；域名是否可见还取决于 DNS、SNI 及其加密部署等条件，不能简单承诺“任何人都不知道访问了哪个站”。

## 观察实验与预期

准备 Node.js、支持 `-addext` 的 OpenSSL 和支持 `--cacert` 的 curl。在空的临时目录生成仅供本机实验、有效一天的自签名证书：

```powershell
openssl req -x509 -newkey rsa:2048 -sha256 -nodes -keyout local-key.pem -out local-cert.pem -days 1 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

保存下面的 `https-local.mjs`，运行 `node https-local.mjs`。此 RSA 密钥用于证书认证，不代表采用 RSA 密钥传输。

```js
import https from 'node:https';
import { readFileSync } from 'node:fs';

https.createServer({
  key: readFileSync('local-key.pem'),
  cert: readFileSync('local-cert.pem'),
}, (_req, res) => res.end('local HTTPS\n'))
  .listen(18443, '127.0.0.1');
```

在另一终端执行：

```powershell
curl.exe https://127.0.0.1:18443/
curl.exe --cacert ./local-cert.pem https://127.0.0.1:18443/
```

预期首次因证书不在默认信任链中而失败；第二次显式指定实验信任材料后返回 `local HTTPS`，并保留主机名校验。若机器已另外信任该证书，首次现象会不同。浏览器信任库与 curl 使用的库也可能不同。不要用跳过证书验证来代替观察；实验结束后 Ctrl+C，清理自己创建的临时文件即可，无需安装系统级根证书。

## 常见误解

- 地址栏表明连接受保护，不代表页面内容、商家信誉或业务逻辑绝对可信。
- HTTPS 不会消除 XSS、越权等应用问题，数据解密后仍需正确处理。
- 自签名证书并非无法加密，缺少的是客户端默认认可的身份信任关系。

## 自检问题

1. 证书由受信任 CA 签发，但域名不同，为什么仍需拒绝连接？
2. 为什么后端接在 HTTPS 代理后，仍需要考虑内部链路？
3. 本地实验中第二条 curl 命令比第一条增加了哪项信任信息？

[继续学习 DNS](./05-DNS.md) · [TLS 握手机制](./06-TLS.md) · [计算机基础路线](../index.md)
