---
title: "Controller SSE 与取消"
description: "手动拥有响应流，验证Guard和DTO先执行，流内错误使用事件结束。"
track: "NestJS"
stage: "06-AI Chat与Agent"
order: 31
date: 2026-12-04
sources:
  - https://docs.nestjs.com/http/server-sent-events.md
  - https://developers.openai.com/api/docs/guides/function-calling
---

# Controller SSE 与取消

<MechanismDiagram id="backend-cancel-propagation" title="取消与流终态：信号必须到达实际工作" />

**读图：** 左列展示客户端断开或总截止汇成一次取消，信号继续传给真实 fetch、流读取或协作任务。正常完成才进入成功提交；右列的取消与错误路径负责中止读取、移除监听和释放锁。箭头表示控制传播，不代表远程服务已回滚。已发送 HTTP 头后不能改写状态码；SSE 必须区分完成、错误、取消与无终态的 EOF。

## 目标、前置与框架选择

前置是ChatService、Interceptor与Filter。本课实现POST SSE，而不是把Observable返回值随意交给普通JSON包装。Nest提供@Sse适合常见事件流；本例需要POST正文、应用Authorization和细致背压/取消，选择@Post配@Res手动控制响应。这个选择带来责任：必须正确end、处理中途异常与客户端断开。

框架装饰器不能改变HTTP头的物理限制。Guard与DTO在处理器前拒绝时仍能返回401/400 JSON；处理器调用writeHead/flushHeaders后，Filter不能再改500。流式失败必须用error事件，让客户端检查done，而不是只看HTTP200。

## 实际Controller骨架

下面代码位于完整项目AiController.stream方法，其依赖由构造函数注入：

```ts
const turn=this.chat.open(request.user.id,input);
const operation=this.lifetime.open(this.settings.timeoutMs);
const disconnected=()=>{
  if(!response.writableEnded)operation.cancel();
};
response.on('close',disconnected);
response.writeHead(200,{
  'content-type':'text/event-stream; charset=utf-8',
  'cache-control':'no-cache, no-transform',
  'x-accel-buffering':'no'
});
response.flushHeaders();
try{
  for await(const event of this.chat.stream(turn,operation.signal)){
    await writeEvent(response,event.type,event.data,operation.signal);
  }
  response.end();
}catch(error){
  if(!response.destroyed&&!response.writableEnded){
    response.end('event: error\ndata: '+JSON.stringify(publicError(error,operation.signal))+'\n\n');
  }
}finally{
  turn.release();
  operation.release();
  response.off('close',disconnected);
}
```

这是一段可在源码逐行对应的方法体，非独立文件。open放在writeHead之前，因此非法或占用会话能正常JSON报错。operation属于当前请求，signal同时受总超时和断开取消约束。finally无论成功还是失败都释放锁和取消句柄，删除监听避免长期累积。

## 输入输出与真实请求

服务启动后：

```powershell
curl.exe -N http://127.0.0.1:3400/api/chat -H 'Authorization: Bearer local-alice-learning-token' -H 'Content-Type: application/json' --data-binary '{"message":"Nest"}'
```

应先meta，再delta，最后done，答案标注fake。curl的-N禁用客户端缓冲，不能保证代理不缓冲；部署时还需观察首块实际到达时间。缺token应401且Content-Type application/json；空message400也不应该发SSE。

## 背压、超时和资源回收

writeEvent用JSON.stringify防止正文换行破坏帧，response.write返回false时await drain，并把signal传给once。客户端接收慢时不无限积累；取消让等待drain也停止。signal传到model.fetch，停止不是仅UI隐藏。

默认15秒总截止贯穿整个生成；不要每次收到delta都无限重置超时，否则恶意或故障上游可永远保持请求。若业务要空闲超时和总超时两个策略，应分别实现和命名。当前项目没有长任务心跳协议，扩展时需让客户端忽略注释帧并保持终态检查。

## 与全局Interceptor和Filter的边界

普通EnvelopeInterceptor可能把数据包成{data}，对SSE没有意义。@Res手动响应意味着该处理器自己拥有发送，不能再return业务对象期待框架重复序列化。@Res({passthrough:true})适合只改header而仍自动返回JSON的Agent端点，两种模式要明确。

ApiFilter负责headersSent前错误，stream自己的catch负责流后错误；未知异常对外通用信息，日志用requestId/路由/耗时，不带完整prompt或供应商key。HTTP200日志不够衡量业务成功，终态error、cancel和completed需分别观察，生产可再补指标。

## 练习、调试和验收

把模型变成先yield一段再抛错，客户端应看到delta后error，没有done；会话再次请求可用且不含部分答案。断开浏览器后测试模型signal被触发，不仅检查按钮状态。若headers already sent，检查是否由Filter/Controller双重发送；若一直挂起，检查catch与finally是否漏end或资源清理。

验收有四组真实HTTP结果：校验失败JSON、正常done、超时error、断开取消。使用离线fake验证协议后，可换真实provider复验同样四组，不能把框架启动日志当流式功能已经完成。

## 正常结束与连接关闭的差别

响应结束表示服务已完成发送，连接关闭可能来自客户端、代理或网络。监听关闭时检查是否已正常结束，避免把每次成功也当取消。取消句柄每请求独立，finally释放监听和会话，不将response保存到单例字段。

浏览器点停止只证明客户端不再等待，服务端测试还要观察模型signal触发。远端供应商是否立即停止计费无法完全保证，应用尽快断开并停止后续工具轮次；不要把取消按钮宣传成绝对撤销所有已发生工作。

## 慢客户端和代理

等待drain限制缓冲，超时限制总时长，容量限制并发，三者分别防不同资源消耗。当前项目没有生产全局配额，单流通过不能推出高并发能力。代理缓冲可能让所有delta最后一次到达，头部提示有帮助但真实链路仍要测。

若增加心跳，注释事件不能算模型进展，也不应无限重置总截止；客户端忽略心跳但仍必须收到done。压缩、负载均衡空闲超时和宿主停止都可能影响流，部署记录要说明直连与代理分别验证。

## 错误观测与测试

HTTP200之后失败需要业务终态指标，日志记录完成、超时或取消而不是统一成功。未知异常公共脱敏，内部受控记录原因，私人prompt和token不入默认日志。请求标识贯穿头与error事件，方便用户报告。

练习先发一块再抛错、在首块前超时、等待drain时取消、去掉done提前EOF。每组客户端都应显示正确终态且会话可重试。验收不以页面有文字为准，而以协议、资源与历史一致性为准。

## 继续学习

[上一课](<../06-AI Chat与Agent/02-ChatService与会话预算.md>) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](<../06-AI Chat与Agent/04-认证DTO与工具权限.md>)

