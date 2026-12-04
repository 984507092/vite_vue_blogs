---
title: "WebSocket Gateway：握手、消息与房间权限"
description: "通过独立可运行实验掌握WebSocket Gateway与失败边界。"
track: "NestJS"
stage: "07-企业架构"
order: 44
date: 2026-12-04
sources:
  - https://docs.nestjs.com/websockets/gateways.md
  - https://docs.nestjs.com/providers.md
---

# WebSocket Gateway：握手、消息与房间权限

## 本课目标

前置HTTP、事件与认证。SSE适合服务器单向流，双向协作和实时状态可用WebSocket。Nest Gateway组织消息处理器和依赖，但Socket.IO协议并不等于原生WebSocket，客户端必须匹配。本课提供真实可运行实验，不把一个装饰器示意当成通信完成。

下载知识库项目，进入labs/realtime，npm ci后npm test。套件第一项实际启动Nest、用Socket.IO客户端经WebSocket传输连接、发送消息并核对结果。第二项是独立定时器测试，下一课单独解释，两种机制没有合并为一个知识点。

## Gateway关键代码

```ts
@WebSocketGateway({transports:['websocket']})
export class NotesGateway{
  handleConnection(client:Client){
    if(client.handshake.auth?.token!=='local-websocket-lesson'){
      client.disconnect(true);
      return;
    }
    client.data.userId='alice';
  }
  @SubscribeMessage('echo')
  echo(@MessageBody()input:unknown,@ConnectedSocket()client:Client){
    if(!client.data.userId)throw new WsException('unauthorized');
    if(!input||typeof input!=='object'||!('text'in input)
      ||typeof input.text!=='string'||input.text.length>100){
      throw new WsException('invalid text');
    }
    return {event:'echo-result',data:{userId:client.data.userId,text:input.text}};
  }
}
```

完整imports、模块、客户端与测试在实验目录，严格编译后运行。输入echo带text，输出echo-result带可信用户与原文本。固定教学token只为本机观察，不是生产账号；真实接JWT应验证握手凭证，并考虑长连接期间过期与撤销。

## 握手通过不代表每条消息有权

连接建立时认证主体，后续每个动作仍检查资源和租户。用户申请加入某房间不能直接按自报字符串加入，先确认成员与资源权限；广播只向受权房间，不用全局广播发送私人笔记。房间名不是安全边界，服务器决定谁可加入。

消息体同样不可信，需要DTO或显式schema，限制长度、频率和类型。WebSocket异常不能原样当HTTP错误，使用适配协议错误事件或确认回调，客户端能关联请求。关联标识帮助并发消息匹配，不能靠“下一个事件就是我的结果”。

## 重连与业务幂等

网络断开后客户端可能重连，内存连接标识会变，未确认消息可能重发。WebSocket可靠字节传输不等于业务恰好一次，写操作带幂等键与版本，必要时服务端保存序列和恢复窗口。当前回显只读演示，没有离线补发和持久消息，明确不算聊天平台完整交付。

多实例房间与广播需要共享适配器，内存状态各自独立；Redis独立路线提供基础设施，接入后仍测试跨实例和权限。粘性连接可能是适配器要求之一，不能只开两个进程就认为实时消息自动共享。

## 背压和容量

高频消息与大载荷会占内存和事件循环，需要每连接、每用户和全局限制，慢客户端可断开或丢弃可丢状态，关键消息则持久队列。不要把所有历史不停广播，按序号增量与受权查询恢复。日志不记token或完整私人内容。

## 练习与验收

改坏token应断开，超长text应受控异常，正常消息结果准确；增加第二用户与房间策略，证明不能加入他人空间。测试重连后重新认证，不把旧client.data当永久身份。验收分别说明连接、消息、资源权限、恢复与多实例，真实回显通过只是第一步。

## 消息确认与关联

双向连接允许多个请求同时在途，应用消息应有受限关联标识，响应或确认回调对应具体动作。只依赖事件顺序会在异步处理速度不同时错位。错误也带同标识，客户端能知道哪次失败，而不是显示一个全局模糊提示。

长连接期间用户可能过期、被移出租户或注销，握手认证不能永久授权。按业务选择消息时重验、短期连接或主动断开，房间成员与缓存及时失效。跨实例撤销需要共享通知，不能只清一个进程Map。

练习两条消息故意不同延迟，确认按标识回到正确请求；撤销用户后不能继续写。再限制消息速率与大小，观察受控错误或断开。验收真实通信、身份时效与资源控制，原实验回显只是可运行起点。

## 继续学习

[上一课](../07-企业架构/09-ABAC属性策略.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-企业架构/11-定时任务与唯一执行.md)

