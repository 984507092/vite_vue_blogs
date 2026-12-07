---
title: "TCP：字节流上的消息边界"
description: "使用长度前缀处理粘包和拆包，限制帧大小并关闭错误连接。"
track: "Node.js"
stage: "07-运行时与诊断"
order: 38
date: 2026-12-04
sources:
  - https://nodejs.org/docs/latest-v24.x/api/net.html
---

# TCP：字节流上的消息边界

<MechanismDiagram id="backend-tcp-framing" title="TCP 分帧：一次 data 不是一条完整消息" />

**读图：** 实线是应用解析状态：任意网络块进入受限缓冲，先判断帧头是否完整，再校验声明长度，最后只取一份完整正文解码。剩余字节回到解析器，因此一块可包含多帧，一帧也可跨多块。右列是长度超限、坏格式或连接中断的失败出口；上限必须在继续分配之前检查，不能相信声明长度后直接申请巨大缓冲。

## 本课目标

前置Buffer和Stream。TCP提供有序可靠字节流，不提供你每次write对应一次data的消息边界。网络可能合并多次写，也可能拆成多块，和SSE消费同样需要缓冲与分帧。本课实现长度前缀回显，不把一个data事件当完整JSON。

## 一个完整受限服务

保存tcp-lab.mjs：

```js
import {createServer,connect} from 'node:net';
import {once} from 'node:events';
function frame(value){
  const body=Buffer.from(JSON.stringify(value));
  const header=Buffer.alloc(4);
  header.writeUInt32BE(body.length);
  return Buffer.concat([header,body]);
}
const server=createServer(socket=>{
  let buffered=Buffer.alloc(0);
  socket.setTimeout(2000,()=>socket.destroy());
  socket.on('error',()=>{});
  socket.on('data',chunk=>{
    buffered=Buffer.concat([buffered,chunk]);
    while(buffered.length>=4){
      const length=buffered.readUInt32BE(0);
      if(length>1024){socket.destroy();return;}
      if(buffered.length<4+length)return;
      const body=buffered.subarray(4,4+length);
      buffered=buffered.subarray(4+length);
      try{socket.write(frame({received:JSON.parse(body.toString('utf8'))}));}
      catch{socket.destroy();return;}
    }
  });
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const client=connect(server.address().port,'127.0.0.1');
await once(client,'connect');
const message=frame({text:'中文TCP'});
client.write(message.subarray(0,2));
client.write(message.subarray(2));
const received=await new Promise((resolve,reject)=>{
  let pending=Buffer.alloc(0);
  client.setTimeout(2000,()=>reject(new Error('响应超时')));
  client.on('error',reject);
  client.on('data',chunk=>{
    pending=Buffer.concat([pending,chunk]);
    if(pending.length<4)return;
    const length=pending.readUInt32BE(0);
    if(length>2048){reject(new Error('响应过大'));return;}
    if(pending.length<4+length)return;
    try{resolve(JSON.parse(pending.subarray(4,4+length).toString('utf8')));}
    catch(error){reject(error);}
  });
});
console.log(received);
client.destroy();
await new Promise(resolve=>server.close(resolve));
```

node tcp-lab.mjs应看到received对象。客户端也积累完整头部和正文，不依赖一次data完整；本次只等一个响应，多请求时需将同样逻辑抽成持续分帧器并按关联标识分发。服务端循环处理多个帧与保留半帧。长度四字节大端约定双方一致，超过上限立即关闭。

## 分帧算法逐步解释

缓冲不足头部先等，头部足够读取正文长度，长度非法拒绝，正文不足继续等，完整后取出并移动剩余。内层循环处理同块中多个帧，外层data处理未来块。JSON解析只对完整正文执行，UTF8字符跨块也不会坏，因为先合并字节。

总缓冲还要容量，恶意客户端可声明小帧却持续发送其他垃圾，解析器必须及时消费或断开；本例每帧上限与短超时适合演示，生产增加总连接、读速率和背压。写返回false时等待排空，不能无限回显大数据。高性能可减少反复拼接，但先保持正确。

## 协议不只有分帧

消息需要类型、版本、关联标识和错误政策，认证与加密也要设计。TCP可靠传输不代表业务恰好执行一次，连接断开时客户端可能不知道远端是否处理；重试需要幂等。自定义协议会承担许多HTTP已有能力，只有实际需求才选择，不为显得底层而重造所有接口。

## 调试与练习

手工把头部拆两块、把两帧合一块、发送超大长度和坏JSON，观察正常解析与受控关闭。客户端若只看某次data会偶然通过，测试必须主动制造边界。不要使用固定睡眠等待网络完成，等待事件并设置超时。

验收能说明字节流、帧、业务消息和任务结果四层，知道底层可靠并不自动带来权限或事务。后续WebSocket也有自己的帧协议，不等于可以忽略应用消息结构。

## 发送端也必须尊重背压

服务端回显调用写入后若返回假，应暂停继续产生新响应或等待排空。读取端仍能收到更多请求时，需要总在途上限，否则客户端大量小帧也能制造大量待写结果。每帧上限只限制单条，不限制总速率与连接数，容量控制要覆盖多个维度。

正文解析成功后还要业务schema，合法JSON数组不一定是有效请求。消息类型与版本需要白名单，关联标识限制长度，错误帧是否关闭连接也要定义。不能把分帧器当成完整安全协议。需要加密时使用受控加密连接与证书验证，不在明文TCP上传密码。

## 客户端完整分帧练习

把服务端同样的缓冲循环提取为纯解析器，客户端也用它；用一组字节数组依次输入，输出应与分块方式无关。测试零字节正文、多个连续帧、只到半头、半正文、过大长度和坏编码。期望消息由独立样本给出，不从同一解析器再生成期望。

连接结束时若还有未完成帧，应报告截断，不能把残余当完整消息。等待响应配总超时与取消，关闭时拒绝所有未完成请求。客户端可能不知道远端是否已执行，重试写动作需要幂等；可靠字节顺序不能解决这一层。

最后比较HTTP、SSE和TCP：它们在不同层提供边界，应用仍需消息结构、身份和终态。验收能主动制造拆包粘包，不依赖本机一次write恰好一次data的偶然结果，才算理解字节流。

## 继续学习

[上一课](../07-运行时与诊断/03-Cluster多进程.md) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](../07-运行时与诊断/05-KeepAlive连接复用.md)

