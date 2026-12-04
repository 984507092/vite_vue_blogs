---
title: "Keep-Alive：连接复用与超时预算"
description: "区分HTTP复用、TCP保活和业务心跳，避免无界连接与错误重试。"
track: "Node.js"
stage: "07-运行时与诊断"
order: 39
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/http.html
---

# Keep-Alive：连接复用与超时预算

## 学习目标

前置HTTP、TCP和取消。本课区分三个容易混淆的机制：HTTP连接复用减少重复建立成本，TCP保活探测某些空闲失联，应用心跳表达协议活跃。它们不等于用户会话，也不能替代请求总超时。理解区别才能正确配置长聊天与普通CRUD。

## 可运行的复用观察

保存keepalive-lab.mjs：

```js
import {createServer,Agent,get} from 'node:http';
import {once} from 'node:events';
const server=createServer((request,response)=>{
  response.end('ok');
});
let connections=0;
server.on('connection',()=>connections+=1);
server.listen(0,'127.0.0.1');
await once(server,'listening');
const agent=new Agent({keepAlive:true,maxSockets:1});
async function request(){
  return new Promise((resolve,reject)=>{
    const operation=get({
      host:'127.0.0.1',port:server.address().port,path:'/',agent
    },response=>{
      response.resume();
      response.on('end',resolve);
    });
    operation.on('error',reject);
  });
}
await request();
await request();
console.log('连接数',connections);
agent.destroy();
await new Promise(resolve=>server.close(resolve));
```

node运行通常连接数为一，两个请求复用同一连接。必须消费响应体，连接才能顺利回池；错误也要监听。此例使用node:http的Agent，不能把这个配置对象直接传给运行时fetch，fetch有自己的实现与连接管理接口，API不可混用。

## 复用的收益与代价

建立连接、加密握手和拥塞启动有成本，复用对连续请求有价值。但连接占系统资源，空闲连接需要回收，上游也可能提前关闭。客户端池大小、服务器空闲超时和代理超时不一致，会导致复用已失效连接的竞态。错误重试只能在明确安全条件下进行，创建请求不因连接重置就自动可重复。

最大连接数不是最大任务数，一个连接可顺序或按协议并发请求；长SSE占用期间不能像短JSON一样很快回池。配额要看实际协议与供应商限制，不能凭一个池参数保证所有请求公平。队列也有上限，过多等待同样消耗内存和用户时间。

## 三类超时分开

连接建立超时限制等到网络可用，头部与正文超时限制接收，业务总截止限制整个任务。空闲连接超时回收未使用连接，不该中断正在正常流式输出的请求；应用总截止则即使持续有少量数据也可能触发，防止无限生成。

TCP保活由系统探测，不保证短时间发现所有网络故障；SSE心跳可防某些代理空闲断开，但不表示模型有效进展。心跳不能无限重置费用与总任务预算，客户端仍需最终完成事件。

## 场景选型

短CRUD适合复用和较短请求超时，模型流需要更长但有界总时间，文件上传另有体积与读速率。数据库池又是另一类连接，不能把HTTP经验直接套过去。所有池都要监控等待、活跃、错误和资源，调参以实测为依据。

## 练习与验收

关闭keepAlive对比连接数，故意不消费正文观察资源行为，再正确恢复。让服务器缩短空闲时间，等待后再发请求，客户端应能处理而非永久卡住。记录连续短请求与长流差异。

验收能解释复用为何省成本、何时回收、哪种超时保护哪一段，以及为什么连接状态不承载当前用户身份。连接优化不会替代认证、幂等和业务终态。

## 空闲与活跃连接的监控

观察连接总数、活跃请求、等待队列与关闭原因，才能知道池太小、上游太慢还是连接泄漏。只看CPU低不能说明服务空闲，可能大量请求在等外部资源。响应不消费、错误不清理和无限流都可能让池无法复用，先查生命周期再增加连接。

代理链每层有自己的空闲时间与请求截止，最短者可能决定断开。配置文档按客户端、代理、应用和供应商分别列，避免一个大超时值掩盖其他层更早终止。重试也需要区分可安全重复的查询和可能已经提交的写入。

练习用一条慢流与若干短请求观察单连接池排队，再增加受控连接数比较。记录吞吐、尾延迟与资源，不只比较最快一次。验收明确连接复用是性能机制，不是可靠交付、用户会话或任务完成证明。

## 继续学习

[上一课](../07-运行时与诊断/04-TCP与消息分帧.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-运行时与诊断/06-CPUProfile性能定位.md)

