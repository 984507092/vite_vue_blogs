---
title: DNS 是怎么解析域名的：递归、迭代与缓存
description: 跟踪一次域名查询，理解授权链、CNAME、TTL、负缓存，并运行只回答本机请求的 DNS 教学实验。
track: computer
stage: 08-核心原理
order: 2
date: 2026-12-07
---

# DNS 是怎么解析域名的：递归、迭代与缓存

## 从“给我一个地址”开始

应用要连接 `course.test`，首先需要可用地址。DNS 解析是围绕名称、记录类型和类别取得资源记录的过程，而不是把整个 URL 变成一个固定 IP。A 查询取得 IPv4 地址，AAAA 查询取得 IPv6 地址，NS 与 CNAME 则承担授权和别名等作用。解析结果可以是多个地址，也可能只有别名或错误。[RFC 1034 的域名与资源记录说明](https://www.rfc-editor.org/rfc/rfc1034.html#section-3)给出了数据模型。

这里的 `.test` 用作实验名称。下面的真实报文实验会显式把 DNS 客户端指向回环地址，不访问公共解析器，也不依赖注册这个名称。

## 一次没有缓存的典型查询

应用通常调用本地解析机制。系统可能先使用已有缓存或 hosts，浏览器也可能采用自己的缓存、安全 DNS 和连接策略。因此，命令行 DNS 工具得到的结果，并不必然与浏览器走过完全相同的路径。

需要查询上游时，末端解析器通常把请求交给递归解析器，要求它给出最终结果或错误。递归解析器在缺少缓存的情况下，依次取得授权线索，再询问负责目标名称的权威服务器。以下以一个已配置公网授权的名称说明层次，实际系统还可能通过转发器继续查询；后面的 `.test` 本地实验不走这条公网路径。

```text
应用 → 递归解析器：请查目标名称的 A 记录
递归解析器 → 根：目标顶级域应问谁？
根 → 递归解析器：这是相应授权线索
递归解析器 → 顶级域服务器：目标区域应问谁？
顶级域 → 递归解析器：这是目标区域的 NS 等信息
递归解析器 → 权威服务器：请给 A 记录
权威服务器 → 递归解析器 → 应用：记录与 TTL
```

递归描述“替请求方完成解析”的服务；迭代描述查询方根据引用继续问下一站。典型情况下是递归解析器执行迭代，而不是浏览器依次直连所有权威服务器。根和顶级域也不保存全网每个主机的完整地址，它们主要帮助定位授权区域。[RFC 1034 的递归与非递归服务](https://www.rfc-editor.org/rfc/rfc1034.html#section-4.3.1)对此进行了区分。

## 别名、缓存与失效怎样叠加

若 `course.test` 是 CNAME，解析器需要沿别名继续寻找所需类型的记录。别名记录与最终地址记录可以有不同 TTL；不能把整个解析链当成一条永不变化的映射。权威服务器提供区域数据，递归解析器则会缓存已取得的记录和授权线索，后续不一定再从根开始。

TTL 表示记录可在缓存中复用的期限，以秒计。通常缓存回答的剩余 TTL 会随时间减少，缓存可以提前淘汰记录，并非必须存满 TTL。地址迁移也没有一个让全球缓存同时切换的“生效按钮”：不同缓存取得记录的时刻不同，应用还可能继续复用旧连接。提前降低 TTL 时，要先等待旧期限消退。

不存在名称的 NXDOMAIN 等否定结果也可能被缓存。类型不存在、名称不存在、解析失败和超时需要区分；“上游暂时没答复”不能直接解释成“域名未注册”。负缓存的规则与 SOA 信息有关，和成功地址记录的缓存并非完全一样。[RFC 2308 的负缓存规则](https://www.rfc-editor.org/rfc/rfc2308.html#section-5)解释了其寿命来源。

## 具体场景：DNS 正确，网页仍连不上

若解析返回旧地址，可以检查缓存、TTL 和权威数据；若地址正确而连接失败，则继续检查目标端口、路由、服务监听、TLS 名称和 HTTP 结果。A 成功而 AAAA 指向不可达地址，也可能造成不同网络上的表现差异，客户端如何尝试多个地址会影响最终耗时。

传统 DNS 能使用 UDP 和 TCP，大响应等情况可能需要 TCP；通用 DNS 实现需要支持两者。[RFC 7766 的传输要求](https://www.rfc-editor.org/rfc/rfc7766.html#section-5)纠正了“DNS 只能 UDP”的印象。DNS over HTTPS 或 TLS 保护查询传输，不等于权威记录内容天然可信；DNSSEC 验证与 HTTPS 网站身份验证也各自解决不同问题。

## 观察实验与预期

安装 Node.js，保存为 `dns-local.mjs`，运行 `node dns-local.mjs`。程序创建只监听 `127.0.0.1:15353` 的教学应答器，固定回答 `course.test` 的 A 查询。它不实现递归、通用解析或缓存。

```js
import dgram from 'node:dgram';
import { Resolver } from 'node:dns/promises';

const question = Buffer.from([
  6, ...Buffer.from('course'), 4, ...Buffer.from('test'),
  0, 0, 1, 0, 1,
]);
const answer = Buffer.from('c00c000100010000000200047f000001', 'hex');
const server = dgram.createSocket('udp4');
let queries = 0;
server.on('message', (query, peer) => {
  if (query.length < 12 + question.length) return;
  if (!query.subarray(12, 12 + question.length).equals(question)) return;
  console.log('本地收到查询：', ++queries);
  const header = Buffer.alloc(12);
  query.copy(header, 0, 0, 2); // 回显查询 ID
  header.writeUInt16BE(0x8500, 2); // 响应、权威回答、回显 RD
  header.writeUInt16BE(1, 4); // 一个问题
  header.writeUInt16BE(1, 6); // 一条答案，TTL 为 2 秒
  server.send(Buffer.concat([header, question, answer]), peer.port, peer.address);
});
server.bind(15353, '127.0.0.1', async () => {
  const resolver = new Resolver({ timeout: 1000, tries: 1 });
  resolver.setServers(['127.0.0.1:15353']);
  try {
    console.log(await resolver.resolve4('course.test', { ttl: true }));
    console.log(await resolver.resolve4('course.test', { ttl: true }));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
});
```

预期两次都得到包含 `address: '127.0.0.1'`、`ttl: 2` 的记录，并打印两次查询。这里 Node.js 的 `resolve4` 接口没有替应用缓存答案，TTL 只是返回的缓存期限信息，不是“客户端一定替你缓存两秒”的指令。应答器也明确不提供递归服务；实验没有验证根到权威的真实递归过程。

## 常见误解与自检

- 权威区数据不是递归解析器的缓存副本；修改它们的方式和责任不同。
- 降低新 TTL 不会主动召回已经发出去的旧缓存。
- 直接访问 IP 可能改变 TLS 名称校验与 HTTP Host，不能总用它等价替代域名访问。

自检：若 CNAME 的 TTL 为 300、最终 A 为 30，三十秒后至少哪部分可能要重查？清空本机缓存后为何仍可能得到旧地址？为什么本地实验有两次查询，却不违反 TTL 规则？请说明你的判断依据。

[回看 HTTP 请求全过程](./01-HTTP请求全过程.md) · [继续学习 TCP 握手与关闭](./03-TCP三次握手与四次挥手.md) · [计算机基础路线](../index.md)
