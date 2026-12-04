---
title: "ModelProvider 与 AI 架构"
description: "通过Symbol与契约注入fake或Responses，解释每层输入输出及密钥边界。"
track: "NestJS"
stage: "06-AI Chat与Agent"
order: 29
date: 2026-12-04
sources:
  - https://docs.nestjs.com/fundamentals/custom-providers.md
  - https://developers.openai.com/api/docs/guides/function-calling
---

# ModelProvider 与 AI 架构

## 本课目标与下载

前置是动态模块、DI和HTTP协议。[下载Nest AI Chat与Agent项目](/learning/nest-ai-chat-agent.zip)，解压进入package.json目录，npm ci、复制.env.example、npm test、npm start。默认3400，离线fake可直接操作。页面输入Alice应用token，问题填Nest或Node，可观察聊天和工具三轮完成。

新项目独立于SQLite知识库，拥有自己的源码、锁文件和客户端，不通过相对路径引用旁边Node示例。纯模型与Agent内核是包内core.js，Nest用.ts文件组织DI、DTO、Guard和Controller。明确这个界限有助于读代码，也避免“换成框架就自动获得所有工程能力”的误解。

## 为什么先定义模型契约

ChatService需要stream(input,signal)产生AsyncIterable文本；AgentService需要complete(input,tools,signal)返回完整output数组。ModelContract描述这两种能力，ModelProvider通过MODEL token持有具体实现。业务服务不拼Authorization，不知道供应商URL，也不决定模型id；这些由服务器入口配置。

TypeScript interface不会运行存在，不能直接用ModelContract作DI token，所以MODEL使用Symbol并@Inject。ModelProvider是运行时类，可直接由构造函数注入。SETTINGS另一个Symbol提供经过校验的配置，工具权限不通过配置模型自由指定。

## 关键代码和解释

src/services.ts的结构如下，可在完整项目中定位：

```ts
@Injectable()
export class ModelProvider{
  constructor(@Inject(MODEL) readonly model:ModelContract){}
}
@Injectable()
export class ChatService{
  private readonly engine:ChatEngine;
  constructor(provider:ModelProvider,@Inject(SETTINGS) settings:Settings){
    this.engine=new ChatEngine(
      provider.model,
      new HistoryStore(),
      {contextBytes:settings.contextBytes}
    );
  }
  open(ownerId:string,input:ChatDto){
    return this.engine.open(ownerId,input);
  }
}
```

第一段只表达依赖，不偷偷建立第二份模型；第二段为当前应用创建一个历史仓库，所有聊天请求共享仓库但每个session独立受权。new ChatEngine在这里是纯业务对象组装，没有绕过需要DI的外部资源。ModelProvider、HistoryStore与Controller责任不同，不把所有逻辑塞进同一个AIService大文件。

## 启动组合与真实供应商

bootstrap的provider数组将MODEL映射为显式options.model或createModel()；前者用于测试，后者读服务器环境。MODEL_PROVIDER=fake生成确定演示，responses生成真实适配器，缺OPENAI_API_KEY或OPENAI_MODEL时失败，不悄悄回退fake。OPENAI_BASE_URL由管理员设置，只接受HTTPS或loopback测试HTTP。

真实adapterPOST /responses，body带instructions/input/tools、store:false和输出token上限。stream解析官方delta/completed；complete保留完整output供工具循环。浏览器仅有应用token，不接收供应商key；请求Body的额外apiKey/model/ownerId被DTO白名单拒绝，用户不能绕开服务器费用和权限策略。

## fake、JS内核与静态检查边界

离线fake明确在答案和meta标注，不代表云模型可用。core.js是完整JavaScript实现，依赖Node标准库，不是空stub；包含预算、历史、Responses适配、工具验证与循环。tsconfig允许JS编译但checkJs:false，因此严格TS检查覆盖Nest包装，不覆盖JS内核所有类型，内核由十项行为测试保护。

为什么保留JS？读者可对照Node版理解框架只组织职责，协议与资源原则不变。若演进为全TypeScript，可给output联合类型、工具参数和错误结构补类型，并保留运行校验；不能只加as断言就声称供应商响应受信任。

## 实际运行与调试

npm test应16项通过，npm start后/health显示fake。切responses需要真实环境key和支持工具的模型，调用可能计费；本课程当前验证离线与本地协议服务器，未把它写成真实云联通。健康显示responses也只说明选中实现，真正成功还要读done或Agent completed。

依赖解析失败先检查MODEL/SETTINGS是否同一Symbol、provider注册与imports；生成401先区分应用Guard401和供应商上游错误；页面没流先检查Controller协议，不要直接修改prompt。

## 练习与验收

在测试提供一个name为recording的模型，记录收到的roles但不记录正文，确认服务使用注入对象而非另new真实供应商。再让stream抛错，应该得到error事件且释放session。验收能画出Controller→ChatService→ModelProvider→adapter和Controller→AgentService→ToolsService两条链，指出每层输入、输出、错误和敏感信息所在位置。

## 类型契约与运行协议相互补充

模型接口能让消费者知道方法名和异步形式，却不能保证远端返回符合类型。adapter仍需检查状态、内容类型、JSON结构与最终完成；工具参数仍需schema二次验证。把外部JSON强制断言成接口，只消除编译提示，不提高可信度。

模型输出中可能有推理、调用和文本，完整保留需要的协议条目，再由业务层提取公开答案。别把所有output简化成一个字符串后还期待Agent能继续，也不把内部推理无条件展示给用户。公共输出和供应商协议是两种不同对象。

## 密钥与模式的可观测性

健康只展示选中provider，不展示key，也不能证明账户可用。真实模式缺配置直接失败，离线模式输出明确标识；不在错误时偷偷回退假答案。这样用户和维护者都知道正在使用什么，避免演示被误认真实AI。

连接失败、上游限流、协议不完整与工具失败分别定位，日志用受控码和请求标识，不打印完整请求配置。重试必须受总时间和次数约束，流已经输出后更不能静默重来造成重复。

## 架构演进练习

增加第二种实现时只改组合入口和adapter，ChatService保持契约，工具权限仍独立。为每个实现跑相同业务契约测试，再加它特有协议测试。不要为了可替换把接口设计成所有供应商功能的巨大并集，先服务实际用例。

验收能说明哪些对象由容器管理、哪些纯对象可手动组装、哪些JS未静态检查、哪些外部条件未联调。清楚边界让后续维护可控，而不是靠框架名称推断可靠性。

## 继续学习

[上一课](../07-企业架构/12-对象存储与短期URL.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](<../06-AI Chat与Agent/02-ChatService与会话预算.md>)

