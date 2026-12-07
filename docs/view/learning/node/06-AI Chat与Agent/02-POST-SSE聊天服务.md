---
title: "POST SSE 聊天服务：先校验再开始流"
description: "实现meta/delta/done/error协议，处理背压、HTTP头与流内失败。"
track: "Node.js"
stage: "06-AI Chat与Agent"
order: 30
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
  - https://nodejs.org/docs/latest-v24.x/api/
---

# POST SSE 聊天服务：先校验再开始流

<MechanismDiagram id="backend-cancel-propagation" title="取消与流终态：信号必须到达实际工作" />

**读图：** 左列展示客户端断开或总截止汇成一次取消，信号继续传给真实 fetch、流读取或协作任务。正常完成才进入成功提交；右列的取消与错误路径负责中止读取、移除监听和释放锁。箭头表示控制传播，不代表远程服务已回滚。已发送 HTTP 头后不能改写状态码；SSE 必须区分完成、错误、取消与无终态的 EOF。

## 本课目标

先运行上一课下载项目。本课沿POST /api/chat写清流式接口。SSE是一种UTF8文本事件格式，不等同于WebSocket；服务器到客户端单向推送，HTTP请求仍可以是POST。浏览器原生EventSource常用于GET且不便自定义Authorization，本项目选择fetch读取响应流，正文里发message和可选sessionId。

请求先经过方法、认证、字节限额、JSON和字段校验，再打开会话。只有这些可提前确定的条件通过，才发送200和text/event-stream。发送头之后就不能把同一响应改成400或500；模型中途失败必须表达为error事件，客户端用终态判断结果。

## 输入、事件与状态约定

message去空格后1到4000字符，请求最大16KiB；sessionId可省略，省略创建新会话，提供时必须属于当前用户。未知字段如apiKey或ownerId直接400。应用身份来自服务器token映射，不能让用户在Body里自报。

事件meta含sessionId、provider、contextBytes；delta只含一小段text；done包含completed状态；error包含受控code/message/requestId。done和error互斥，不允许既报错又发done。客户端保存sessionId用于追问，但只有服务端commit成功的问答会进入下一次上下文。

## 可复制的客户端请求

在项目运行时另存chat-cli.mjs：

```js
import {parseSse} from './src/core.js';
const response=await fetch('http://127.0.0.1:3300/api/chat',{
  method:'POST',
  headers:{
    'content-type':'application/json',
    authorization:'Bearer '+process.env.APP_TOKEN
  },
  body:JSON.stringify({message:'Node'}),
  signal:AbortSignal.timeout(10000)
});
if(!response.ok)throw new Error(await response.text());
let completed=false;
for await(const record of parseSse(response.body)){
  const data=JSON.parse(record.data);
  if(record.event==='meta')console.log('会话',data);
  if(record.event==='delta')process.stdout.write(data.text);
  if(record.event==='error')throw new Error(data.message);
  if(record.event==='done')completed=true;
}
if(!completed)throw new Error('响应提前结束');
console.log('\n已收到最终完成事件');
```

PowerShell先设置APP_TOKEN为.env中Alice应用token，再执行node chat-cli.mjs；结束可Remove-Item Env:APP_TOKEN。预期先打印会话元数据，再逐步输出明确fake回答，最后完成事件。这个脚本给出完整输入和消费方式，不要求你先读完整ZIP猜如何调用。

## 服务端关键代码及逐段解释

项目写事件的实际函数是：

```js
import {once} from 'node:events';
async function writeEvent(response,type,data,signal){
  signal.throwIfAborted();
  const frame='event: '+type+'\ndata: '+JSON.stringify(data)+'\n\n';
  if(!response.write(frame)){
    await once(response,'drain',{signal});
  }
}
```

JSON.stringify使文本内换行保持在JSON字符串内，不会伪造新的event行。双换行结束事件；网络块和事件边界没有一一对应，客户端必须累积。write返回false意味着下游缓冲趋满，不是这段内容丢失；等待drain防止慢浏览器让服务端无限积累输出，signal让等待也能取消。

响应头包括no-cache,no-transform和x-accel-buffering:no，减少中间层缓存/聚合。它们是提示，不保证每个代理都遵守；真实部署仍需检查首块延迟和代理配置。当前示例没有长空闲心跳，因为总生成超时较短，扩展长任务可发送注释心跳，同时保持超时与断开清理。

## 错误如何跨过流边界

JSON解析前失败返回普通JSON，客户端先看response.ok和Content-Type；模型异常在SSE开启后捕获，用error帧结束。HTTP日志可能状态仍200，所以还要记录终态/aborted或业务错误码，不能仅用HTTP成功率衡量流服务。

ChatEngine用try/finally释放会话锁；只有模型正常完成并且signal未取消才commit。下游断开不再尝试写错误；上游EOF无completed拒绝，历史不保存部分答案。停止按钮因此不只是停止显示，还会减少后续无用工作。

## 排查、练习与验收

curl加-N观察事件，若等很久突然全部出现，检查代理缓冲与客户端是否误用response.json；若中文乱码检查增量TextDecoder；若重复数据检查是否把累积全文当delta再次追加；若headers already sent检查错误边界是否在流后又发送JSON。

练习发送空message，预期400且没有SSE头；超时应error无done；正常应done无error；取消后同会话重试不会409。验收同时记录HTTP状态、事件顺序、最终终态和历史效果，四个层次一致才是完成。

## 业务终态要进入观测而非只看HTTP

流在发送头时已经是成功状态，中途超时仍可能在访问日志里显示成功。因此请求级统计要另外记录完成、取消、超时和模型失败，必要时记录首字等待与总耗时。不能用HTTP成功率直接代表生成成功率，也不能把用户主动停止算成模型故障。

客户端只收到部分内容时，服务器未必知道最后一字是否真正到达。完成事件是协议承诺，不是远端用户阅读证明；需要更强确认可设计客户端回执，但成本和隐私另行评估。当前项目仅承诺服务端正常生成并发送终态，历史提交不等于浏览器永久保存。

## 连接长时间存在带来的资源

每条流占连接、缓冲、取消句柄和会话锁，慢客户端可能长期占用。背压控制内存，总截止限制时间，容量限制连接与模型并发，三者互补。当前演示有会话容量但没有生产全局并发配额，公开前要补，不应因为单流稳定就称可高并发。

代理可能压缩或缓存，负载均衡空闲超时也可能断流。部署验收在真实链路观察首块和停止，而不是只用直连本机结果推断。若增加心跳，它只维持连接，不应重置总任务预算，也不代表模型正在有效工作。

## 测试协议完整性

测试把一个事件分成多块、多个事件合成一块，确认消费端都能处理；中途异常无done，正常只有一个done，错误只有受控error。模型返回换行、引号和中文时JSON序列化仍保持帧边界，不用手工拼未经转义文本。

练习让下游故意慢读，观察服务等待排空；取消时即使正在等待也应结束。再让当前会话超时后重试，确认锁释放和部分历史不提交。验收不仅是能看见逐字输出，还包括连接、终态、资源和状态一致性。

## 终态的唯一性

每次生成应恰好有一个成功或失败终态，取消后不再发送成功。测试统计done与error数量，避免某个捕获后仍落到通用完成分支。终态唯一与会话只提交一次相互对应，是流协议和业务状态保持一致的关键。

## 继续学习

[上一课](<../06-AI Chat与Agent/01-模型适配与真实Provider.md>) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](<../06-AI Chat与Agent/03-会话历史与上下文预算.md>)

