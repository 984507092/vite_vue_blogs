---
title: "Fetch、AbortSignal 与超时：取消必须传到实际工作"
description: "从客户端断开追踪到下游fetch，区分超时、取消、HTTP失败和提前EOF。"
track: "Node.js"
stage: "05-高级进阶"
order: 25
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/globals.html
---

# Fetch、AbortSignal 与超时：取消必须传到实际工作

<MechanismDiagram id="backend-cancel-propagation" title="取消与流终态：信号必须到达实际工作" />

**读图：** 左列展示客户端断开或总截止汇成一次取消，信号继续传给真实 fetch、流读取或协作任务。正常完成才进入成功提交；右列的取消与错误路径负责中止读取、移除监听和释放锁。箭头表示控制传播，不代表远程服务已回滚。已发送 HTTP 头后不能改写状态码；SSE 必须区分完成、错误、取消与无终态的 EOF。

## 目标、前置和实际场景

前置是Promise、HTTP和错误边界。本课解决AI聊天最常见的资源泄漏：浏览器点了停止，页面不再显示，但服务器仍在调用模型，继续耗时甚至计费。真正取消要把“用户不再需要结果”从浏览器传到当前HTTP请求，再传入下游网络操作。仅设置一个布尔变量、停止拼接字符串，不会自动关闭正在等待的fetch。

另一个问题是超时。连接已建立不代表模型一定产生结果，网络也可能永远不返回完整事件。超时要覆盖整个生成生命周期，不只覆盖建立连接的那几毫秒。课程使用一个总截止信号约束请求，同时允许客户端断开和服务退出更早触发取消。

## 取消信号的执行机制

AbortController拥有可写的abort方法，signal是只读通知对象。调用abort后signal.aborted变为真，reason保存原因；它不会强制打断任意JavaScript代码。使用者必须在支持signal的API中传入它，或在自己的循环中调用throwIfAborted。长CPU循环若从不检查信号，仍然会阻塞到结束。

AbortSignal.timeout产生超时信号，AbortSignal.any将多个信号组合，任何一个触发即可结束工作。创建一次请求的controller，每个请求都有独立截止时间；不要把一个全局controller复用给所有请求，否则一位用户停止会中断其他人。已取消的signal不能重置，下一次请求要创建新的controller。

## 可运行的下游超时实验

保存abort-lab.mjs，Node24直接运行，无第三方包：

```js
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';

const upstream=createServer(async(request,response)=>{
  await delay(200);
  response.end('late answer');
});
upstream.listen(0,'127.0.0.1');
await once(upstream,'listening');
const cancellation=new AbortController();
const signal=AbortSignal.any([
  cancellation.signal,
  AbortSignal.timeout(30)
]);
try{
  const response=await fetch(
    `http://127.0.0.1:${upstream.address().port}`,
    {signal}
  );
  console.log(await response.text());
}catch(error){
  console.log('被取消',signal.aborted,signal.reason.name);
}finally{
  await new Promise(resolve=>upstream.close(resolve));
}
```

执行 `node abort-lab.mjs`，预期不会打印late answer，而是取消状态和TimeoutError。注意本地上游示例的delay没有接收signal，所以上游处理器仍会完成它自己的等待；这正好说明取消网络接收不等于能控制远端任意代码。真实供应商能否及时停止计算，由其协议和服务实现决定，应用要尽快断开并记录取消，不夸大为绝对零费用。

第一步用随机端口避免冲突；第二步在fetch之前组合signal；第三步await response.text也受同一个请求信号影响。若只用Promise.race让超时Promise先返回，fetch仍可能在后台进行，因此本课不用race替代实际abort。finally关闭自己创建的服务器，测试结束不会悬挂端口。

## 接入聊天接口的正确位置

Node请求对象的close语义不应简单当成“用户断开”：请求体正常接收结束也可能触发相关生命周期。项目监听响应response.close，并在response.writableEnded为假时认定客户端没有正常完成接收。该事件调用当前请求controller.abort，组合后的signal传给模型fetch、生成循环与等待drain。finally移除监听，避免短请求积累事件处理器。

取消与失败的结果也要区分。超时是资源策略，服务可返回明确MODEL_TIMEOUT；用户断开后客户端已经不接收，服务器不应再努力写一份JSON；供应商返回HTTP429或500应转换成上游失败，不能把供应商原始响应连同密钥相关信息原样暴露。

## 调试、反例和练习验收

在下载AI项目中启动fake，发送长一点消息，页面点停止，观察状态变为已取消；自动测试还用一个等待signal的模型，真实关闭HTTP连接后断言模型收到abort。这比只验证按钮文字变化可靠。再用很小MODEL_TIMEOUT_MS验证error事件，没有done，也没有部分assistant历史。

常见错误是catch所有AbortError后当成功返回空字符串，这会让历史保存空答案；另一个错误是在接收第一块后删除超时，后续流卡住就无限占用。还要检查超时是否在请求开始创建，以及读取正文和工具循环是否一直沿用相同signal。

练习把上面的30毫秒改成500，预期正常得到late answer；再用setTimeout调用cancellation.abort模拟用户停止，比较reason。验收能沿浏览器、HTTP连接、AbortController、模型fetch四个层次解释取消链，指出当前进程能保证的清理和远端供应商仍可能存在的边界。

## 取消政策要明确谁还能接收结果

请求被取消后，服务端可能已经从供应商得到部分内容，客户端也可能显示了一段；它们不应被标记为完整答案。历史提交只在最终完成时发生，取消保留屏幕临时文字供用户辨认，但后续模型上下文不自动包含它。若产品希望保存草稿，应单独状态存储，不能与已完成消息混淆。

供应商收到连接断开是否立即停止计算并退还费用，不由本进程完全控制。应用能保证尽快发送取消、停止继续读取和工具调用、释放自己的资源；不能承诺远端绝对零消耗。这个限制应写在运维与费用设计，而不是让按钮文字制造错误预期。

总超时与每阶段超时也不同。连接建立、首字等待、流空闲和整个任务可有独立策略，但每个都要命名并说明；多个控制器应组合而非覆盖，最早触发者决定原因。调试记录原因类别和阶段，不把所有取消都统计成供应商故障。

## 不支持信号的任务怎样处理

某些库没有取消入口，停止等待不能阻止内部工作。可以在结果到达时丢弃并释放会话，但资源仍在占用；应评估替换库、用工作线程隔离或限制并发。不要用一个外层超时承诺包装后就声称任务已终止，测试应观察实际工作是否结束。

取消监听注册时要考虑信号已经触发。支持信号的标准API会检查，手写承诺则先看已取消再监听，避免错过事件永久等待。监听设一次并在结束时移除，防止会话长时间反复请求后积累闭包引用。

练习模拟“先取消再调用任务”和“运行中取消”，两种都必须有界结束。再让一个不支持取消的假任务继续计数，观察外层返回与实际停止的差别。验收时用事实区分协议取消、应用清理和远端执行，报告不夸大。

## 继续学习

[上一课](../04-项目实战/06-部署备份与项目交付.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](../05-高级进阶/02-Worker与CPU任务.md)

