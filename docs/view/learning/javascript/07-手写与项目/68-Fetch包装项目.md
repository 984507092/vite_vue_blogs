---
title: "Fetch包装：HTTP、解析、限额与取消"
description: "包装 HTTP、JSON、字节限额、超时与取消，不隐式重试写入副作用。"
track: javascript
stage: 07-手写与项目
order: 68
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
---

# Fetch包装：HTTP、解析、限额与取消

<MechanismDiagram id="browser-fetch-response-boundaries" title="Fetch：请求完成、HTTP状态与响应体" />

**读图：** 左列按调用方真实等待的步骤展开：fetch 得到 Response 后仍需判断 HTTP 状态，再读取响应体并做结构校验。HTTP 404 通常不会让 fetch 自身拒绝；取消、网络失败和浏览器策略限制则可能使其拒绝。右列是跨源访问的浏览器边界，某些请求先进行预检，未通过时业务请求可能尚未发送；也可能请求已发出但响应不可读。因此 CORS 错误不能证明服务端没有产生副作用。

每个页面重复检查status、JSON、超时和取消，容易遗漏。项目src/request.mjs把这些横切行为集中，但不把业务数据验证或认证隐藏成万能拦截器。前置是Fetch与AbortSignal。

## 请求契约

fetchJson接收url和有限选项，默认GET、三秒超时、六十四KB响应上限；可注入fetcher以无网络测试。响应先检查ok、Content-Type，再流式读取并限字节，最后UTF-8解码与JSON解析。HTTP、类型、大小与取消保留不同错误。

不自动重试写请求，避免重复副作用；body存在时JSON.stringify并设置类型，序列化也可能失败。认证与跨域由调用环境明确配置，工具不把秘密写死，也不宣称任意URL都安全。

## 完整无网络实验

在javascript-lab保存request-lab.mjs，运行node request-lab.mjs：

```js
import { fetchJson, HttpError } from './src/request.mjs';
const fetcher = async () => new Response('{"title":"JS"}', {
  headers: { 'content-type': 'application/json' }
});
console.log(await fetchJson('/notes', { fetcher }));
try {
  await fetchJson('/missing', { fetcher: async () => new Response('', { status: 404 }) });
} catch (error) { console.log(error instanceof HttpError, error.status); }
try { await fetchJson('/large', { fetcher, maxBytes: 2 }); }
catch (error) { console.log(error.name); }
```

预期对象、true与四百零四、RangeError。注入假响应验证处理逻辑，不代表真实网络与CORS已验收。

## 流读取与清理

先response.text再检查长度已经把大内容读入内存，不能称流限额；项目reader逐块累计，超限cancel并releaseLock。finally清超时timer与外部signal监听，成功和失败两路都释放。

底层fetcher必须遵守signal，任意自定义Promise不响应就无法强行中止；测试用假fetcher明确实现取消。网络取消也不保证服务端写入未发生，幂等属于业务层。

## 业务验证与前端状态

JSON可解析不表示字段正确，调用方按schema校验notes数组、id和标题。旧请求返回前核对当前任务id，错误界面保留用户输入。不要所有异常返回空列表，让404、解析失败和无数据混淆。

## 响应体读取

边读边累计字节，超限取消reader并释放锁；先全量text再检查不是资源上限。UTF-8 fatal解码可发现损坏输入，JSON.parse之后仍需业务字段验证。状态、媒体类型与内容分别检查。

外部signal与内部超时要合并，成功失败都移除监听和timer。注入fetcher需遵守signal，任意Promise不能强制终止。写请求无自动重试，避免重复副作用。

## 真实集成

假Response测试协议分支，真实本机HTTP再测编码、取消与服务行为；浏览器还涉及CORS与凭据。三类证据分开，不能单测通过就说公网可用。


## 接口消费者

封装只保证传输和解析，notes字段仍可能错误，业务schema另验。JSON合法不等于权限有效，认证与资源范围由服务端判断。客户端URL也需受产品范围限制，任意代理请求是另一种能力。

旧请求结果晚到用任务id拒绝更新，超时取消不证明服务端没执行。写操作重试用幂等，工具默认不自动重发；错误类型让界面给具体恢复方向。


## 上限与取消的测试

用ReadableStream分多块产生响应，确认超过maxBytes时reader被cancel，timer和signal监听都清理。只用小字符串Response测试不了流限额全部行为，必要时增加故障注入。底层fetcher不遵守signal时，封装不能强制中断任意任务。

JSON解析后返回业务数据前仍做schema，工具不验证所有资源字段。HTTP成功、格式正确与业务有效分三层，用户反馈和日志相应分类。


## 限额与响应生命周期

Content-Length 只能作为提示，可能缺失，也未必等于解码后读取的大小。包装器需要在消费响应流时累计实际字节，超限停止读取，避免先完整 text 再检查导致峰值内存已发生。限额错误与 JSON 语法错误应让调用者分辨。

超时应覆盖本次请求和响应体读取，并在所有出口清理计时器与外部取消监听。测试不仅伪造 fetch 拒绝，还应提供分块响应与读取中取消，确认不会在接口返回后继续保留资源。封装减少重复，不意味着网络与业务可靠性从此无需设计。

## 练习与验收

运行npm test中的HTTP、类型、大小、超时与预取消测试；再用本机真实接口验证编码。验收说明哪些是传输契约、哪些仍由业务处理，工具不会隐式重试写操作。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch) · [阶段](./index) · [路线](../index)。

[上一课：手写Emitter：订阅、一次性与递归分发](./67-手写Emitter.md) · [下一课：简易路由：匹配、深链接与监听清理](./69-简易路由项目.md)

