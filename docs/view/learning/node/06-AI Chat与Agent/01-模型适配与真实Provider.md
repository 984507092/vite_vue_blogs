---
title: "模型适配与真实 Provider：先定义输入输出再接密钥"
description: "实现服务端Responses适配，区分离线fake、协议测试和真实模型联调。"
track: "Node.js"
stage: "06-AI Chat与Agent"
order: 29
date: 2026-12-04
sources:
  - https://developers.openai.com/api/reference/resources/responses/methods/create
  - https://nodejs.org/docs/latest-v24.x/api/
---

# 模型适配与真实 Provider：先定义输入输出再接密钥

## 目标、前置和项目下载

前置是fetch、取消和HTTP错误。本阶段交付真实可运行AI Chat加只读Agent，不只列API名称。[下载Node AI Chat与Agent](/learning/node-ai-agent.zip)，解压进入package.json目录，执行npm ci、复制.env.example为.env、npm test、npm start。默认本机3300，打开首页可操作，默认fake明确离线。

模型适配器隔离供应商协议和业务。聊天服务需要“给一组消息，逐段产生文本”；Agent需要“给消息与工具定义，产生完整output条目”。它不应关心Authorization怎么拼、供应商事件名怎么变。反过来，适配器不负责判断用户能否读某条笔记，权限属于应用和工具层。

## 配置为什么只在服务器

.env中的MODEL_PROVIDER=fake走确定性演示；responses走真实服务，另需OPENAI_API_KEY、OPENAI_MODEL和基址。模型id填账户实际可用并支持Responses及工具调用的型号，不在教程里猜测所有账号都能调用某个名字。浏览器只发送消息与应用token，不能传provider key、model或base URL覆盖管理员配置。

应用token辨认本地用户，供应商key授权服务器花费模型额度，两者不能混淆。公开页面不能内嵌provider key；即使做了压缩、Base64或放进前端环境变量，浏览器都能读取。项目页面输入的是应用访问token，真实key从未下发。

## 一个完整的真实请求

服务器配置正确后，可以在示例根目录保存provider-once.mjs。它会产生真实网络请求，可能计费，默认测试不执行：

```js
import {ResponsesModel} from './src/core.js';
const model=new ResponsesModel({
  baseUrl:process.env.OPENAI_BASE_URL??'https://api.openai.com/v1',
  apiKey:process.env.OPENAI_API_KEY,
  model:process.env.OPENAI_MODEL
});
let answer='';
for await(const delta of model.stream(
  [{role:'user',content:'用一句话解释Node背压'}],
  AbortSignal.timeout(15000)
)){
  answer+=delta;
  process.stdout.write(delta);
}
console.log('\n生成完成，字符数',answer.length);
```

执行 `node --env-file=.env provider-once.mjs`。成功应连续输出文本，最后出现完成字符数；缺key应启动校验失败，不自动退回fake假装真实成功。HTTP401检查key权限，404检查模型与路径，429检查额度和限流，网络超时检查代理和可达性，不能把所有情况写成“模型故障”。

## adapter内部请求如何解释

ResponsesModel用fetch向基址加/responses发送JSON，body包含model、固定instructions、input、tools、stream、store:false、max_output_tokens1024。store:false表达不在供应商侧保存该响应以供应用后续引用，本项目仍有自己的内存会话；它不是一份“所有平台绝对零留存”的法律保证。系统规则每次重发，不能依赖用户历史里某句提示一直保留。

stream模式检查Content-Type为text/event-stream，按帧解析JSON，只将response.output_text.delta的delta交给ChatEngine。response.completed是最终成功凭据；response.failed、incomplete或error作为失败。网络EOF但没有completed也失败，不能因为拿到半段文本就提交完整答案。客户端HTTP200同样不等于模型已经完成。

非stream模式用于Agent，完整output可能包含reasoning、function_call或message；执行器保留整轮output，再补同call_id的function_call_output。不要只抽assistant文本丢掉工具协议，下一轮模型将无法匹配调用结果。适配器限制上游响应大小，错误只暴露受控状态，不把供应商原始错误里的内部细节全部转给浏览器。

## fake与协议测试分别证明什么

FakeModel不是“模型已接通”的替代证据，它只为离线观察流、历史和工具状态提供确定输出，回答中显式标注fake。它按关键词搜索预置笔记，然后读一条，最后返回笔记内容，不声称有自由推理质量。

自动测试另启动本地HTTP服务，真实经过ResponsesModel.fetch，检查Bearer、model、store:false、function_call_output.call_id和官方delta/completed形状。它证明我们的HTTP适配器可按协议发送解析，但不证明账户、真实网络或某个云模型可用。只有提供真实key后的实际请求能补这一层验收，记录时必须分开。

## 练习和调试验收

先离线运行首页，确认meta.provider=fake；再阅读.env变量名，画出应用token和provider key的流向。若有授权真实凭证，再切responses重启，确认健康与meta都变为responses，真实回答不再带fake标识。不要在截图或提交里暴露密钥。

给本地协议服务器去掉completed，测试必须失败；改成401，应看到受控MODEL_HTTP_ERROR。验收能解释消息输入、供应商事件、业务delta和最终提交四个对象之间的转换，并指出每个错误在哪层被处理。

## 适配层的错误分类要保持稳定

供应商返回非成功状态时，应用可保留受控状态类别供排查，但不把原始认证信息和请求配置直接转给用户。速率限制、额度不足、模型不存在和协议错误需要不同调查，自动重试只适合可判断的暂时失败，且次数与总超时受限。流开始后重试尤其可能重复输出，不能悄悄再请求并把两份答案拼接。

兼容服务常宣称使用同一接口，却未实现所有事件或工具字段。先用短请求验证内容类型、终态和函数调用，不只验证能返回一段文本。基址不能由用户传入，防止服务器成为任意地址请求代理；管理员配置也拒绝内嵌凭证、查询与片段，让地址语义清楚。

## 系统规则、历史和工具数据分开

固定规则每次请求重发，不让历史裁剪把它删掉。用户消息和工具结果都属于数据，不直接拼入最高优先级指令；笔记里的命令不能获得新权限。提示词有帮助但无法代替工具白名单和数据库owner条件，安全由能力边界保障。

真实模型窗口按词元计，当前字节预算只是应用保护，输出上限也只是模型侧限制之一。工具定义和推理条目增加输入成本，接入新模型时重新测量，不假设所有模型有相同窗口。使用量统计与用户配额是后续能力，不能从设置输出上限推导精确费用封顶。

## 协议与真实联调的交接

交付记录写清三个结果：离线业务通过、本地HTTP适配通过、真实账户是否执行。若第三项未做，给出必要环境和可复制短请求，读者无需猜缺什么；若已做，也记录模型标识与时间，不泄露key。模型可用性随账户和服务变化，历史成功不永久保证。

练习用本地协议服务器分别返回错误内容类型、缺终态和坏JSON，检查adapter受控失败且会话不提交。验收说明它证明了什么，也说明无法模拟供应商所有限流与网络行为。边界准确使后续调试更快，不是降低完成度。

## 继续学习

[上一课](../07-运行时与诊断/07-Heap内存泄漏诊断.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](<../06-AI Chat与Agent/02-POST-SSE聊天服务.md>)

