---
title: "Fetch：HTTP成功、响应体与跨域"
description: "区分 HTTP 状态、网络失败和解析失败，理解响应体一次消费及跨域。"
track: javascript
stage: 04-浏览器与安全
order: 47
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
---

# Fetch：HTTP成功、响应体与跨域

<MechanismDiagram id="browser-fetch-response-boundaries" title="Fetch：请求完成、HTTP状态与响应体" />

**读图：** 左列按调用方真实等待的步骤展开：fetch 得到 Response 后仍需判断 HTTP 状态，再读取响应体并做结构校验。HTTP 404 通常不会让 fetch 自身拒绝；取消、网络失败和浏览器策略限制则可能使其拒绝。右列是跨源访问的浏览器边界，某些请求先进行预检，未通过时业务请求可能尚未发送；也可能请求已发出但响应不可读。因此 CORS 错误不能证明服务端没有产生副作用。

fetch收到404为什么没有进入catch？网络请求有传输成功与HTTP业务状态两层，前置是Promise和JSON。本课讲Response、一次性响应体与跨域，后面手写封装会落实超时和大小限制。

## fetch返回什么

fetch返回Promise，通常在响应头可用时得到Response；HTTP404/500仍可能是fulfilled，需要检查ok或status。网络失败、取消等会拒绝，JSON解析又可能单独失败。把所有失败都当catch网络错误，会漏掉重要状态。

响应体是流，json/text等消费通常只能一次；想多次读取需合理clone，但大体积克隆也有内存与背压成本。Content-Type声明与实际内容都可能错误，先核对再解析，外部结果仍需业务schema验证。

## 无公网实验

保存fetch.mjs，Node22+运行node fetch.mjs：

```js
const response = new Response('{"items":[1,2]}', {
  status: 200, headers: { 'content-type': 'application/json' }
});
console.log(response.ok, response.status);
console.log(await response.json());
try { await response.text(); } catch (error) { console.log(error.name); }
const missing = new Response('not found', { status: 404 });
console.log(missing.ok);
```

预期true/二百、对象、TypeError、false。这个实验验证响应体契约，不发网络；真实接口测试还要通过本机HTTP验证状态、编码和取消。

## 跨域不是权限替代

浏览器CORS限制脚本读取跨源响应，服务端需要正确允许来源与凭据；Node请求不受相同浏览器策略，不代表接口可公开无认证。no-cors通常得到不透明响应，不能拿它绕过读取限制。Cookie、credentials与CSRF又是相关但不同问题。

查询参数用URLSearchParams，JSON body明确Content-Type，GET通常不放body。用户输入不能直接拼任意URL访问内部资源，服务端代理更需目标限制。前端环境变量也可能被打包公开，不保存秘密。

## 取消与可靠性

给fetch传AbortSignal，结束清计时器和监听；Promise.race本身不停止底层。写请求超时不等于服务端没执行，重试需幂等。读取大响应要限制字节，不先全部text再判断大小，项目封装采用reader边读边限额。

## 响应流与限额

Response头可用不代表body已读完，json解析还可能失败。响应体通常一次消费，clone可能增加缓冲与内存；大内容边读边限字节，不先全部text后检查。Content-Type也只是声明，最后仍校验业务字段。

取消需signal传到底层并清timer，race只决定外层先结束。写请求超时可能已提交，重试需幂等；读请求也设次数和总预算。客户端请求id防旧结果覆盖新状态。

## 跨域与凭据

浏览器CORS、Cookie credentials和CSRF分别处理，Node能请求不证明浏览器可读。no-cors不能获得正常JSON，前端环境变量也不能藏秘密。


## 错误分类的体验

网络、HTTP、解析、业务与取消用不同状态，用户能知道改输入还是稍后重试。把所有catch返回[]会把故障当无数据，后续可能误删或覆盖。日志保留请求id与状态，不打印凭据。

请求体JSON序列化也会失败，BigInt、环等需明确数据契约；headers与body不是任意对象自动安全。URL用结构API，服务端代理限制目标，避免任意内部地址访问。


## 真实请求的验收矩阵

构造本机服务返回二百JSON、四百文本、二百非法JSON和缓慢响应，分别确认HTTP、类型、解析与超时错误。假Response帮助稳定单测，但不会覆盖网络编码、CORS、代理和服务端副作用。每层证据说明范围，不互相冒充。

URL与headers可能含敏感信息，日志记录请求id和必要路径，避免把Authorization打印。客户端环境变量不保密，真正秘密放后端受控环境。前端请求失败也不应自动把全部资料转发到第三方备用服务。


## 练习与验收

对本机接口测试二百、四百、非法JSON、错误类型、超时和取消，分别映射错误。验收区分网络、HTTP、解析与业务失败，不用一条catch返回空对象掩盖。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch) · [阶段](./index) · [路线](../index)。

[上一课：浏览器存储：持久化、版本和失败恢复](./46-浏览器存储.md) · [下一课：XSS：数据进入可执行上下文](./48-XSS与可信边界.md)

