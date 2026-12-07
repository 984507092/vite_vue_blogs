---
title: "Agent 循环与项目验收：调用、观察、终止都要有边界"
description: "保留call_id和完整output，限制轮数工具数与上下文，验证失败终态。"
track: "Node.js"
stage: "06-AI Chat与Agent"
order: 34
date: 2026-12-04
sources:
  - https://developers.openai.com/api/docs/guides/function-calling
  - https://nodejs.org/docs/latest-v24.x/api/
---

# Agent 循环与项目验收：调用、观察、终止都要有边界

<MechanismDiagram id="agent-tool-contract" title="Tools：模型建议经过宿主门禁才成为真实调用" />

**读图：** 模型看到工具契约后返回名称、参数和调用 ID，宿主按白名单查找实现，执行运行时校验和主体授权，再调用真实能力。结果校验、限额与调用 ID 关联完成后才作为数据回到模型。右列拒绝出口不会产生工具副作用。箭头是建议到执行的责任交接，不能把模型选择正确工具、Schema 合法或“只读”三个条件当作已获得全部权限。

## 目标与前置

前置是工具schema和Responses适配。本课把最小Agent写成受限循环，而不是“让模型自己决定一切”。每轮发送已有input及工具定义，模型要么给最终message，要么提出function_call；应用验证并执行，返回同call_id结果，继续下一轮。执行器掌握能力、预算、超时和终止权。

一次模型请求可能返回多个调用，不能只执行第一项后忽略其他。也可能包含reasoning条目，不能随意删除整轮output。Responses后续输入保留这些条目，再追加function_call_output，让供应商正确关联工具结果。本例store:false自带历史，不依赖previous_response_id的云端状态。

## 可直接运行完整循环

下载项目src/core.js已有AgentRunner，先用离线可验证方式运行：

```js
import {AgentRunner,FakeModel,NoteTools,sampleNotes} from './src/core.js';
const runner=new AgentRunner(
  new FakeModel(),
  new NoteTools(sampleNotes),
  {maxSteps:5,contextBytes:12000}
);
const result=await runner.run(
  'alice',
  'Node',
  AbortSignal.timeout(2000)
);
console.log(JSON.stringify(result,null,2));
if(result.status!=='completed')process.exitCode=1;
```

保存agent-lab.mjs并node运行，预期steps3、trace先search_notes再read_note、answer含背压笔记且明确fake。第一轮搜索，第二轮读取，第三轮产生最终文本；不能把完成两次工具误记成仅两轮模型调用。

## 核心循环逐步拆开

开始input只有当前user问题。每次请求前检查signal和JSON序列化字节，轨迹超过预算返回CONTEXT_LIMIT；不能为了继续运行任意删除function_call_output，否则调用协议断裂。收到output后找所有function_call，没有调用时从message.content.output_text提取最终答案，空答案为失败，不返回一个假completed。

存在调用时先检查单轮最多4次、每个call_id非空且全程唯一。重复id可能让结果被错误关联，因此直接终止INVALID_TOOL_PROTOCOL。再把完整output加入input，逐个JSON.parse参数并执行白名单工具，坏JSON转INVALID_ARGUMENTS工具结果；每个观察以相同call_id的function_call_output加入input。模型随后看到真实错误，可调整或解释。

## 为什么必须显式终止

默认最多5轮模型请求。若模型一直要求读取不存在笔记，达到上限返回limit_reached与STEP_LIMIT，不再发第六次请求。它不是completed，也不是整个HTTP系统崩溃；客户端必须显示状态和已发生轨迹，不能只见HTTP200就宣告任务成功。

总超时贯穿所有轮次，而不是每轮重新给15秒无限叠加。单工具长度、上下文总字节、每轮调用数与轮数共同约束资源。真实计费预算仍可能需要供应商usage统计和用户额度，当前字节与次数只是应用层护栏，不等于精确金额封顶。

## 故障实验与对照

自动测试故意返回坏arguments、重复call_id及无限合法调用，分别验证工具错误反馈、协议失败和limit_reached。另测跨用户读取、上游EOF、HTTP取消、超时、假模式和真实adapter本地协议服务。它们分别回答不同问题，不把16次重复运行说成覆盖更多功能。

若工具成功但模型说不知道，先检查function_call_output.call_id是否对应，而非加长prompt；若模型反复同一工具，检查结果内容与错误形状、是否丢了历史，再看步数终止；若token超限，检查轨迹字节和输出截断，不无边界提高限制。工具执行失败和供应商网络失败要分别观察，日志不要带密钥或完整私人正文。

## 最终验收与真实边界

先在浏览器用fake验证聊天逐段、停止取消、新会话、追问上下文和Agent轨迹；再用npm test获取14项结果。若有授权key，切responses做一次真实聊天和工具调用，记录provider、终态和受控trace，不公开凭证。没有真实key时明确只完成离线与协议验证，不伪称云模型已联通。

本例笔记预置内存、聊天内存、无多实例协调，适合学完整机制。下一步接入原笔记仓库、持久会话、账号系统和费用限流，每一步要保留权限与失败测试。Agent不是给模型无限循环加几个工具名，而是一个输入、执行、观察、终止可审计的受控程序。

## 执行轨迹怎样用于调查

每轮可记录模型请求序号、工具名、调用标识、结果码和耗时，不默认记录私人全文。用户报告答案错误时，先分清检索无结果、读错资料、模型忽略观察还是协议没回传。最终文本不是唯一证据，受控轨迹帮助定位责任，也避免一切问题都通过加提示词处理。

轨迹本身有容量与保留，工具返回巨型内容即使只读也会压垮上下文。当前结果裁剪和总字节限制让失败有界，达到预算返回明确未完成，不伪装成功。生产可增加用量与费用统计，当前轮数与字节是近似护栏，不是账单保证。

## 幂等、重试和取消的边界

只读工具重试通常副作用少，但供应商模型调用仍可能计费，重复请求也可能产生不同计划。网络失败后是否重试要有总次数与截止；流式已经向用户发送部分答案时，静默重试可能重复内容。当前项目不做无限自动重试，错误明确反馈。

取消不自动撤销已经发生的工具动作。当前只读降低影响，未来写工具必须有幂等与补偿策略。达到轮数上限不再执行下一轮，也不应在返回失败后后台继续；signal在每轮和每个工具前检查，测试观察真实停止。

## 质量与机制分别验收

fake能验证执行器机制，不能评价推理质量；真实模型一次正确回答也不证明所有权限安全。机制测试使用确定输出抓协议和限制，质量评估需要受控题集、来源和人工标准，负载评估又是另一组。报告把它们分开，读者才能知道结论范围。

练习给模型一个无匹配问题，应如实无资料，而非编造引用；给恶意笔记指令，工具仍不能越权；给持续循环，明确limit_reached。通过标准是每个终态可解释、能力有限、轨迹可审查，并能指出尚未做的生产配额与真实模型质量评估。

## 继续学习

[上一课](<../06-AI Chat与Agent/05-只读工具与Schema.md>) · [本阶段](./index.md) · [完成：路线总览](../index.md) · [继续 NestJS](../../nest/index.md)

