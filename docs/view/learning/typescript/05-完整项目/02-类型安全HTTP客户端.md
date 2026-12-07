---
title: 类型安全 HTTP 客户端
description: 把类型安全 HTTP 客户端的原理、完整项目和失败验收串起来。
---

# 类型安全 HTTP 客户端

<MechanismDiagram id="browser-fetch-response-boundaries" title="Fetch：请求完成、HTTP状态与响应体" />

**读图：** 左列按调用方真实等待的步骤展开：fetch 得到 Response 后仍需判断 HTTP 状态，再读取响应体并做结构校验。HTTP 404 通常不会让 fetch 自身拒绝；取消、网络失败和浏览器策略限制则可能使其拒绝。右列是跨源访问的浏览器边界，某些请求先进行预检，未通过时业务请求可能尚未发送；也可能请求已发出但响应不可读。因此 CORS 错误不能证明服务端没有产生副作用。

项目 ApiClient 的 get 接收 `Parser<Value>`，而不是只有 `get<Value>`()。返回类型从解析器推断，实际 response.json 先保存为 unknown，再由解析器校验。这样 Article 类型来自验证代码，而不是调用者写一个泛型参数就被信任。

```ts
import { ApiClient } from './client.js'
import { parseArticle } from './domain.js'
const client = new ApiClient('https://local.invalid', async () =>
  new Response(JSON.stringify({ id: '1', title: '已解析', status: 'draft', revision: 1 }))
)
const article = await client.get('/articles/1', parseArticle)
console.log(article.title)
```

此片段在完整项目的 client、domain 模块上下文中使用。完整实现还检查 HTTP 状态、支持 AbortSignal，并限制请求路径必须属于相对基地址的绝对 API 路径。请求 URL 和响应类型是两层契约，不能因为类型匹配就允许任意外部地址。

## HTTP 与解析错误

非二百响应先抛 HttpError，不能把错误正文当作正常 Article 解析。网络失败、取消、HTTP 错误与结构错误应分别处理，界面才能给出准确反馈。重试只针对有明确幂等语义的操作，并服从总预算，不能看到异常就重复提交订单。

Axios 的泛型响应声明同样不执行运行校验。若接入 Axios，应把 response.data 当作 unknown 交给同一 parser，拦截器不要把下载、二进制和 SSE 强行包成 JSON。课程选择原生 fetch 减少依赖，但原则不依赖库。

## 验收

运行测试注入本地 fake fetch 返回畸形 JSON、五零三和合法响应，分别确认解析拒绝、HTTP 错误和正确实体。fake 只替网络边界，解析器真实运行；若要证明某后端协议，需要再连接实际服务测试。

## 输入、地址、状态、结构依次建立证据

路径先限制为应用内绝对路径，再经标准网址解析，最终地址必须仍在配置源。仅检查开头一条斜杠不够，反斜杠规范化可能变成另一主机，这次回归已复现并修复。类型是文本不代表安全网址，地址策略必须真实比较。

发送后先判断HTTP状态，失败不把错误正文当文章；成功再解析JSON语法，接为未知，最后交parser验证结构。泛型结果从parser返回关系推断，不由调用方任意指定。这个顺序让协议错误、语法错误与结构错误保持不同来源。

## 错误不能只凭一个类名判断

网络失败可能也是类型错误，schema也可能抛类型错误，所以不能写一个类型判断就断言是哪种。当前客户端保留原异常，调用方可按阶段包受控错误并保留原因；HTTP有专门状态类，取消保留中断名称，语法坏通常是语法异常。公共界面脱敏，内部定位阶段。

信号传入真实fetch才能取消网络，测试注入函数若忽略信号就不能证明实际断开。当前测试覆盖错误传播与参数，真实服务联调另做；不要因异步返回正确类型就声称所有取消路径已验证。响应体大小也还需额外网络预算，本例解析器上限不阻止先读入巨型正文。

## Axios迁移如何保留原则

若换库，把响应数据先视为未知，用同一parser；状态语义、取消接口与拦截器都按版本核对。泛型参数不会新增schema，下载和SSE走专门消费方式，不强制统一普通JSON。库选择改变API，不改变可信数据需要运行证据的事实。

练习对相同客户端注入五种结果：合法、状态失败、坏JSON、坏结构与取消，断言原原因或稳定公开映射。再给跨源路径回归确认网络函数根本没调用。验收包括发送前与接收后两端边界，不仅是成功拿到一篇文章。

[阶段目录](./index.md) · [TypeScript 路线](../index.md) · [项目下载](/learning/typescript-lab.zip)

[上一课](../05-完整项目/01-项目结构与运行.md) · [下一课](../05-完整项目/03-分页类型与校验.md)

