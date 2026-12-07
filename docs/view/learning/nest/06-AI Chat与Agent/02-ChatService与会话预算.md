---
title: "ChatService 与会话预算"
description: "把历史、归属、并发和提交事务放在服务层，按完整问答裁剪上下文。"
track: "NestJS"
stage: "06-AI Chat与Agent"
order: 30
date: 2026-12-04
sources:
  - https://docs.nestjs.com/providers.md
  - https://developers.openai.com/api/docs/guides/function-calling
---

# ChatService 与会话预算

<MechanismDiagram id="ai-token-context-budget" title="token 与上下文：计数依模型，预算覆盖完整请求" />

**读图：** 左列把文本交给对应模型的分词与消息封装，得到输入预算；右列还有工具定义、多模态计量和需要保留的输出空间。它们共同参与请求能否容纳的判断，而非简单按字数截取历史。箭头表示计数与预算依赖，不声称所有服务的输入输出限制完全相同。应用的字节预算是资源保护，不能冒称精确 token 计数或最终账单。

## 学习目标

前置是ModelProvider。本课解释ChatService真正负责什么：接受可信owner和已验证DTO，打开会话、组装预算内历史，调用模型生成，成功后提交。Controller只处理HTTP，模型adapter只处理供应商协议，二者都不应该拥有当前用户的长期可变字段。

模型本身不因为看见sessionId就记得过去，每次请求仍需要input。应用历史不是日志，更不是默认永久存档；本项目使用内存Map，重启丢失、闲置过期，必须在产品说明中明确。若要持久保存，应设计数据库归属、删除和并发版本，而非直接把Map写到任意文件。

## 请求与提交的执行过程

Guard验证应用token后设置request.user.id；DTO保证message非空及sessionId格式。ChatService.open把owner与DTO交给HistoryStore，存在会话检查owner，不存在或他人返回404，busy返回409。新会话生成UUID，id只是索引，不充当登录凭证。

open不会把当前问题立刻写进已提交history，只产生本轮input与release/commit句柄。stream先发meta，逐个delta加入局部answer；模型正常completed且signal未取消才commit。失败、取消、输出超限均在finally释放，当前问题和部分答案不进入下一轮，避免用户重试时历史重复或模型基于半句回答推断。

## 可以直接验证的服务行为

在项目根保存history-check.mjs：

```js
import {ChatEngine,FakeModel,HistoryStore} from './src/core.js';
const engine=new ChatEngine(new FakeModel(),new HistoryStore(),{contextBytes:12000});
const first=engine.open('alice',{message:'Nest'});
for await(const event of engine.stream(first,AbortSignal.timeout(2000))){
  if(event.type==='done')console.log('第一轮完成',event.data.sessionId);
}
const second=engine.open('alice',{message:'再解释一次',sessionId:first.id});
console.log(second.input.map(item=>item.role));
console.log('预算字节',second.bytes);
second.release();
try{engine.open('bob',{message:'偷看',sessionId:first.id});}
catch(error){console.log(error.status,error.code);}
```

node history-check.mjs预期roles为user、assistant、user，Bob为404。这个实验使用项目真实纯内核，不需启动HTTP，可帮助理解服务内部；最终仍要用HTTP测试证明Guard传入了正确owner，不能只凭内核测试推断路由安全。

## 预算不是简单截取最后几条

JSON序列化input后按UTF8字节测量，超预算时每次删最旧user+assistant两条，当前消息始终保留。只删一条会让assistant失去问题；按字符串截断可能切掉代码或语义；当前消息单独太大应413，不静默丢弃用户内容。

字节是应用资源代理量，不是精确token。固定系统规则、工具schema、输出token还需要模型窗口余量；本例max_output_tokens1024是输出上限，不会自动压缩输入。不同供应商token化不同，生产需根据具体模型计数和费用策略，不把12000字节叫12000token。

## 容量与并发为什么必须一起管

最多100会话、闲置30分钟过期、每会话40条历史，限制内存增长。清理不删除busy会话，容量满503，不无限创建。相同会话并发409确保提交顺序清楚；不同会话可以并行，但真实服务还需全局/用户生成并发与额度限制，本例未实现分布式容量控制。

不要在singleton ChatService上放currentUser/currentAnswer；跨await后其他请求可能覆盖它。owner显式参数、answer局部变量、session按key隔离，各自生命周期清晰。request scope可以隔离部分对象，但不能替代持久会话锁，更不能自动跨实例协调。

## 调试与练习验收

meta中contextBytes可观察裁剪，不要记录全部正文。先模拟很小预算，检查最旧完整轮被移除；再超大当前问题应拒绝。取消后再次open同session，应无部分历史且不永远409。跨用户id应404，即使浏览器手工复制也不例外。

验收包含输入roles、字节、提交时刻、锁释放与owner五个维度。页面显示“第二次回答”不能证明模型收到第一轮，必须检查受控测试中的input。服务数据生命周期说明准确，才不会把短时内存聊天误售成可恢复会话系统。

## 会话提交可以看作一个小事务

当前轮输入与答案先在局部准备，只有完整成功才把两条一起加入history，失败不发布。它是内存层原子更新，不是数据库事务；进程崩溃仍丢失。持久化时要让一轮和版本一起提交，避免只存问题或只存答案。

同会话锁保证单实例顺序，容量保证内存有界，两者不等价。用户可创建多个会话绕开单会话busy，因此生产还需用户与全局并发、费用配额。不能因为Map最多一百项就认为生成请求数也最多一百，生命周期和限额范围要明确。

## 裁剪对回答的实际影响

模型只知道实际发送内容，旧轮删除后可能失去约定。界面可以提示上下文范围，重要事实从受权资料重新检索，不依赖无限聊天记忆。自动摘要是新功能，可能丢细节或注入，需独立评估，不能当零成本替代原文。

预算按序列化字节，系统提示、工具schema和输出余量另计，不能把它标成精确token。不同模型窗口和计费不同，接入时核对规格并用真实usage评估，当前护栏只防明显资源增长。

## 调试与隐私

在离线测试查看roles和长度足够验证历史，不必生产打印全文。会话过期与用户删除是不同政策，持久化后要考虑备份和日志副本；当前内存清理不能宣传完整隐私系统。

练习取消一轮后重试、让旧历史超预算、用另一用户提交同id、并行同会话，逐项验证状态和input。验收说明谁拥有历史、何时提交、何时删除和崩溃后从哪里恢复；当前答案是内存丢失，明确即可。

## 继续学习

[上一课](<../06-AI Chat与Agent/01-ModelProvider与AI架构.md>) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](<../06-AI Chat与Agent/03-Controller-SSE与取消.md>)

