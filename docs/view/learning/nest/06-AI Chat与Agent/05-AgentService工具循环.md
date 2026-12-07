---
title: "AgentService 工具循环"
description: "用DI组合模型与工具，保持call_id协议并返回明确终态。"
track: "NestJS"
stage: "06-AI Chat与Agent"
order: 33
date: 2026-12-04
sources:
  - https://docs.nestjs.com/providers.md
  - https://developers.openai.com/api/docs/guides/function-calling
---

# AgentService 工具循环

<MechanismDiagram id="agent-tool-contract" title="Tools：模型建议经过宿主门禁才成为真实调用" />

**读图：** 模型看到工具契约后返回名称、参数和调用 ID，宿主按白名单查找实现，执行运行时校验和主体授权，再调用真实能力。结果校验、限额与调用 ID 关联完成后才作为数据回到模型。右列拒绝出口不会产生工具副作用。箭头是建议到执行的责任交接，不能把模型选择正确工具、Schema 合法或“只读”三个条件当作已获得全部权限。

## 目标与前置

前置是ModelProvider与ToolsService。本课将受控Agent循环装入Nest服务，让Controller不承担推理状态。AgentService依赖模型和工具，构造AgentRunner；HTTP层传可信owner、question和signal。框架提供组织方式，不改变模型调用、观察和终止的协议原则。

Agent不是一个“永远问模型下一步”的while(true)。它有输入、允许能力、资源预算、错误政策和终止条件。模型只提出建议，应用决定可否执行、执行几次、什么时候结束。没有这些边界，即使工具都是只读，也会出现无限请求和费用消耗。

## 服务组装与完整调用

项目src/services.ts中：

```ts
@Injectable()
export class AgentService{
  private readonly runner:AgentRunner;
  constructor(
    provider:ModelProvider,
    tools:ToolsService,
    @Inject(SETTINGS)settings:Settings
  ){
    this.runner=new AgentRunner(
      provider.model,tools,
      {maxSteps:settings.maxSteps,contextBytes:settings.contextBytes}
    );
  }
  run(ownerId:string,question:string,signal:AbortSignal){
    return this.runner.run(ownerId,question,signal);
  }
}
```

这里服务没有currentUser字段，每次run的状态在局部input/trace/seen中。默认maxSteps5，单轮调用最多4，输入轨迹预算12000字节。Controller的总timeout信号贯穿整个run，不是每轮重新给予完整截止时间。

运行完整服务后，POST /api/agent正文{question:"Nest"}，携带Alice应用token。预期data.status=completed、steps3，trace先search_notes再read_note，answer引用Nest DI笔记并标fake。trace两个工具不等于只有两次模型请求，最后产生答案也是一轮。

## call_id协议逐步解释

模型返回output数组，可能含reasoning、function_call和message。循环保留整轮output，而非只取某个function对象。每个function_call有call_id，执行结果以function_call_output和同一个call_id加入input。这个关联让模型知道哪份结果回答哪次调用；用自己重新生成id或只按工具名匹配，在多次同名调用时会错位。

arguments是JSON字符串，先parse再验证schema。工具错误转成结构化观察，让模型可以调整；协议级错误如call_id缺失或重复则终止failed，因为继续无法确定结果归属。工具名不在白名单不会临时注册或执行，应用不会“帮模型找一个同名函数”。

## 三种业务终态

completed必须有最终文本；failed表示协议、预算或空答案等无法继续；limit_reached表示达到最大轮数仍无最终答案。HTTP200代表请求被成功处理成一个任务结果，不代表Agent已经解决问题，前端必须检查data.status。上游网络超时则可能HTTP504，和业务循环的limit_reached不是同一类。

输出很长时adapter与工具结果有尺寸限制；轨迹超预算不随意删中间调用，因为会破坏协议，直接返回CONTEXT_LIMIT。生产可设计摘要或受控压缩，但必须保留调用关联，不能用删除所有历史“让它再想一次”掩盖预算问题。

## 故障定位和测试方法

结果反复调用同工具，先检查上一轮结果有没有正确call_id、JSON内容是否包含错误、是否遗漏output，然后才调整提示。工具返回NOT_FOUND是数据/权限结果，不一定是数据库故障；UNKNOWN_TOOL是能力边界；供应商401是认证配置，分别定位。

自动测试覆盖坏arguments、重复id、无限调用、跨owner与完整三轮。DI测试真实使用ToolsService，不mock成永远成功，否则看不到权限和参数错误。模型替换为确定输出有助于验证循环，但不证明实际云模型推理质量，报告要分开。

## 练习与验收

给fake第一轮返回两个不同call_id的只读调用，确认每份结果都有对应output且trace顺序清楚。再返回重复id应failed，持续合法读missing应limit_reached，取消应停止后续轮次。验证日志不含密钥和完整私人正文。

验收说明每轮输入、输出、工具结果、终止状态，以及重启后不保留trace的内存边界。接入持久知识库时只替换ToolsService数据源，保留权限查询和循环测试；不要让模型直接拿DatabaseService执行任意SQL。

## 轨迹不是无限累积的记忆

每轮完整output和工具结果用于维持协议，增长必须受预算。简单删除中间调用会破坏关联，所以当前超过上限直接未完成；未来若做摘要，要保留调用结构和关键事实，并测试供应商兼容。工具正文裁剪和单轮调用数限制也不能省。

trace给用户解释来源，也可能包含私人内容。当前fixture可展示，生产按用途投影标题与必要片段，日志只记工具名、标识和结果码。不要为了可观测性把整个资料库复制到第三方诊断系统。

## 失败类别驱动行动

参数错误可作为观察让模型调整，未知工具不执行，重复call_id属于协议失败，轮数耗尽属于未完成，网络超时属于外部调用失败。将它们全变成“没有答案”会丢掉可行动信息，前端也无法正确提示。状态和稳定码比完整文案更适合程序判断。

重试受总截止与次数约束，不能让模型失败后在后台继续。只读降低副作用，但供应商调用仍可能计费；写工具更需要幂等和补偿。取消不回滚已完成的外部动作，因此能力设计先于提示词优化。

## 练习与验收

让模型同轮提出两个不同id调用，检查每份结果精确对应；重复id直接失败；持续读取不存在资料达到limit，不发下一轮；取消后无后续工具。测试真实工具，不mock永远成功。

质量评估与机制测试分开：fake保证确定轨迹，不证明推理质量，真实一次回答正确也不证明权限安全。验收分别记录循环机制、工具边界、浏览器离线和真实provider是否执行，结论才可复用。

## 继续学习

[上一课](<../06-AI Chat与Agent/04-认证DTO与工具权限.md>) · [路线索引](../index.md) · [本阶段](./index.md) · [下一课](<../06-AI Chat与Agent/06-AI项目验收与部署边界.md>)

