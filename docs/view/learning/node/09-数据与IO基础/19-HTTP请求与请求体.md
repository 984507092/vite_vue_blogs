---
title: "HTTP 请求与请求体：从方法、头部到受限字节"
description: "真实发送POST JSON，分清请求与响应，校验媒体类型、字节和结构。"
track: "Node.js"
stage: "09-数据与IO基础"
order: 62
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
---

# HTTP 请求与请求体：从方法、头部到受限字节

<MechanismDiagram id="backend-http-input-response" title="HTTP 输入：字节限额、解析、契约和业务逐层推进" />

**读图：** 请求先匹配方法与路径，检查媒体类型并受限读取真实正文，随后解码、解析和运行时验证，最后才执行业务。左列箭头是正常处理依赖，右列为可在发头前返回的受控错误；业务开始流式响应之后不能再改成 JSON 错误状态。块边界不是 JSON 边界，Content-Length 也不能代替实际字节计数；停止缓存与是否继续排空、何时关闭连接是另外的资源政策。

## 本课目标

前置文件、Buffer与JSON。HTTP请求由方法、目标、头部和可选正文组成，响应有状态、头部和正文。网址查询与正文不是一回事，POST也不自动表示正文一定JSON；Content-Type说明格式，服务器仍需验证实际语法和字段。客户端控件不是可信边界，任何人都能自己构造请求。

Node请求正文是可读流，收到的每块是字节，块不对应完整JSON。先累计真实字节并限制，再统一UTF8解码、JSON解析、结构验证。Content-Length可缺失或不可靠，不能只信声明。标题字符上限与整个正文体积又是两层，中文尤其说明差别。

## 真实服务与客户端一次完成

下载基础项目，在根目录保存request-lab.mjs：

```js
import {once} from 'node:events';
import {createFoundationServer} from './src/http.js';
const server=createFoundationServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port;
try{
  const response=await fetch(base+'/api/total',{
    method:'POST',
    headers:{'content-type':'application/json'},
    body:JSON.stringify({unitPrice:'0.10',quantity:3})
  });
  console.log(response.status,response.headers.get('content-type'));
  console.log(await response.json());
  const bad=await fetch(base+'/api/total',{
    method:'POST',
    headers:{'content-type':'text/plain'},
    body:'not-json'
  });
  console.log(bad.status,await bad.json());
}finally{
  await new Promise(resolve=>server.close(resolve));
}
```

执行应200及总价0.30，错误媒体类型415。随机端口避免与你其他项目冲突，测试启动真实HTTP连接，不需要手工另开服务。使用fetch不会因为HTTP400或500自动拒绝，先检查状态，不能把错误正文按成功实体解析。

## 服务端怎样拒绝输入

基础项目readJson只接受JSON媒体类型，应用保留最多4096字节的正文内容，超限清缓存并排空输入后413；解析坏400。上限约束应用保留的数据，不保证网络总接收量、立即拒绝或整个连接的内存只有4096字节。这个排空策略仍让慢客户端占连接，因此配请求和头部超时。Node的超时还受连接检查粒度等机制影响，配置5秒或3秒不代表精确到点就中断；需要严格总截止时应另设受控计时器、关闭策略与相应测试。正式公网还需代理限额、速率与总容量，本例只本机学习。

解析后要求仅unitPrice和quantity，金额必须规范字符串，数量是受限安全整数。数字0.1虽然JSON合法却不符合金额协议，防精度从入口就丢失。未知admin字段拒绝，不把整个对象铺进业务。

## 错误与响应契约

400表示输入需要改，413表示总正文太大，415表示格式不支持，500表示未预期系统问题。公共错误不泄露堆栈与内部路径。成功总价是文本和币种，BigInt只在内部，避免JSON序列化失败。每个请求恰好结束一次，发送后不再改头。

网络失败、超时、HTTP失败、JSON语法与字段错误各有原因，调用方不要统一说网络坏了。客户端取消需传signal，服务可停止后续昂贵工作，但当前总价计算很短，不靠取消替代体积限制。

## 练习与验收

发送坏JSON、文本类型、大中文正文、数字单价、额外字段和正常请求，分别核对状态、类型与数据。正文超过四千字节即使字符数不到四千也应超限。响应体消费后关闭服务，测试不悬挂。

验收能从请求方法和字节一路讲到干净业务输入与响应，知道HTTP200与业务内容都要检查，不把“接口地址能打开”当完整请求处理。

## 为什么客户端成功解析也不等于业务正确

错误响应同样可能是合法JSON，必须先看状态与契约再使用字段；HTTP200的任务接口也可能返回未完成业务状态，需要按端点定义。当前总价200表示已完成短计算，不把它推广到AI流和后台任务。

请求体读取完成不等于用户一定接收响应，网络可能在计算后断开。对创建或支付这类写动作，重试可能重复，需要幂等与查询确认；本课只读式计算没有持久副作用，重试政策较简单。路由语义影响重试，不靠捕获任何异常就重发。

练习记录原始状态、头部和正文，对坏JSON与字段错误分别定位。再让客户端取消，确认不会出现第二份响应。验收把传输、语法、结构和业务四层分开，错误提示才有实际行动方向。

## 继续学习

[上一课](./18-流式文件读写.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./20-服务与路由最小链路.md)

