---
title: "NestJS 从0到1：知识库、AI与企业架构"
description: "77个独立知识点，HTTP框架、模块、全局请求组件、监听事件与完整项目。"
track: "NestJS"
stage: "路线总览"
order: 0
date: 2026-12-04
sources:
  - https://docs.nestjs.com/first-steps.md
  - https://developers.openai.com/api/docs/guides/function-calling
---

# NestJS 从0到1：知识库、AI与企业架构

> 第一次写接口，先跟着做：[从零写login与注册路由](../backend-business/03-NestJS接口实战/00-从零编写login接口.md)。按文件创建、请求参数、处理函数、运行和测试步骤，完成真实账号密码登录，再带Token访问订单。

> 业务实战补充：[企业后端与 SaaS 订单](../backend-business/index.md)把接口与路由、全局 Token、SSO、角色/菜单/功能权限、租户数据库、订单状态机、事务锁、Redis 和消息队列串成一套课程，提供 Node / NestJS / Python 可运行参考与流程图。

> 中文社区文档：[NestJS 中文入门](https://docs.nestjs.cn/introduction/)。查具体 API 时，可对照各课引用的英文官方文档和示例锁定版本。

本后端路线共有 **77个独立知识点、九个阶段**，每个知识点一个编号文件，索引不计课程。先讲机制和执行过程，再运行代码，观察正常与失败，最后练习验收。前置JavaScript、Promise和HTTP；基础不足先完成[Node路线](../node/index.md)。

第一次接触服务框架，可先读[HTTP框架与模块基础](./09-HTTP框架与模块基础/index.md)：从[Express](./09-HTTP框架与模块基础/01-Express是什么.md)、[Fastify](./09-HTTP框架与模块基础/05-Fastify是什么.md)到Nest的[Controller](./09-HTTP框架与模块基础/13-Controller控制器.md)、[Service](./09-HTTP框架与模块基础/14-Service与Provider.md)和[Module四种配置](./09-HTTP框架与模块基础/15-Module配置关系.md)。[Python FastAPI](./09-HTTP框架与模块基础/08-FastAPI是什么.md)单独对照，不与Node的Fastify混用。原有路径保留，完成环境准备后先读这个基础阶段，再进入请求生命周期与核心能力。

推荐学习顺序为 **01 环境与基础 → 09 HTTP框架与模块基础 → 08 请求与生命周期 → 02 核心能力 → 03 工程化 → 04 项目实战 → 05 高级进阶 → 07 企业架构 → 06 AI Chat与Agent**。编号保留原路径，学习路线按基础依赖排序；先看懂Controller、Service与Module，再进入AI集成。

统一Node24 LTS，实际验证24.18.0。Nest12.6.3、TypeScript5.9.3、ESM/NodeNext与装饰器元数据，统一tsc后执行dist。不把示例依赖装进博客主站。

## 项目下载与运行

- [知识库API](/learning/nest-knowledge-api.zip)：SQLite迁移/审计事务、scrypt/JWT、归属CRUD/分页、Swagger，11项测试；labs另含Prisma、真实WebSocket/调度和对象存储签名实验。
- [Nest AI Chat与Agent](/learning/nest-ai-chat-agent.zip)：DI模型服务、DTO/Guard、POST SSE与客户端、取消/超时/工具权限，严格编译加16项测试。
- [HTTP框架与模块基础实验](/learning/http-frameworks-lab.zip)：Express5、Fastify、Nest两种真实适配器、模块与反射、全局组件、端口监听和事件；独立Node锁文件与Python子项目，26课均有可运行观察代码。

解压进入package.json所在目录：

```sh
node --version
npm ci
npm test
```

按README复制配置与生成随机密钥，再npm start。知识库3200，AI3400，改源码先npm run build。AI默认明确离线fake，不调用公网；真实provider需服务器key和实际可用模型，key不放前端。离线浏览器Chat/SSE/Agent已验证；本地协议测试不等于真实云账户联调，不宣称真实key已调用。

## 九阶段课程

### 01-环境与基础

[阶段说明与验收](./01-环境与基础/index.md)

- [环境与第一个 Nest 应用](./01-环境与基础/01-环境与第一个Nest应用.md)
- [TypeScript 类型与编译](./01-环境与基础/02-TypeScript类型与编译.md)
- [类、装饰器与元数据](./01-环境与基础/03-类装饰器与元数据.md)
- [Controller 与请求参数](./01-环境与基础/04-Controller与请求参数.md)
- [Provider 与依赖注入](./01-环境与基础/05-Provider与依赖注入.md)
- [Module 与依赖组织](./01-环境与基础/06-Module与依赖组织.md)

### 09-HTTP框架与模块基础

[从服务框架开始的基础入口](./09-HTTP框架与模块基础/index.md)

- [Express 是什么](./09-HTTP框架与模块基础/01-Express是什么.md)
- [Express 服务与路由](./09-HTTP框架与模块基础/02-Express服务与路由.md)
- [Express 中间件](./09-HTTP框架与模块基础/03-Express中间件.md)
- [Express 异步与错误](./09-HTTP框架与模块基础/04-Express异步与错误.md)
- [Fastify 是什么](./09-HTTP框架与模块基础/05-Fastify是什么.md)
- [Nest ExpressAdapter](./09-HTTP框架与模块基础/06-NestExpressAdapter.md)
- [Nest FastifyAdapter](./09-HTTP框架与模块基础/07-NestFastifyAdapter.md)
- [FastAPI 是什么：Python 对照](./09-HTTP框架与模块基础/08-FastAPI是什么.md)
- [FastAPI 路由与请求校验](./09-HTTP框架与模块基础/09-FastAPI路由与请求校验.md)
- [FastAPI sync def 与 async def](./09-HTTP框架与模块基础/10-FastAPI同步与异步.md)
- [请求生命周期、正文与响应](./09-HTTP框架与模块基础/11-请求生命周期与正文响应.md)
- [Nest 装饰器执行与反射](./09-HTTP框架与模块基础/12-Nest装饰器执行与反射.md)
- [Controller 控制器](./09-HTTP框架与模块基础/13-Controller控制器.md)
- [Service 与 Provider](./09-HTTP框架与模块基础/14-Service与Provider.md)
- [Module 四种配置关系](./09-HTTP框架与模块基础/15-Module配置关系.md)
- [FeatureModule 与共享模块](./09-HTTP框架与模块基础/16-FeatureModule与共享模块.md)
- [同步异步 Provider 与服务读写](./09-HTTP框架与模块基础/17-同步异步Provider与读写.md)
- [装饰器工厂与自定义元数据](./09-HTTP框架与模块基础/18-装饰器工厂与元数据.md)
- [@Global模块：导入、导出与实例边界](./09-HTTP框架与模块基础/19-Global全局模块.md)
- [全局Pipe：useGlobalPipes与APP_PIPE](./09-HTTP框架与模块基础/20-全局Pipe.md)
- [全局Guard：useGlobalGuards与APP_GUARD](./09-HTTP框架与模块基础/21-全局Guard.md)
- [全局Filter：useGlobalFilters与APP_FILTER](./09-HTTP框架与模块基础/22-全局Filter.md)
- [全局Interceptor：useGlobalInterceptors与APP_INTERCEPTOR](./09-HTTP框架与模块基础/23-全局Interceptor.md)
- [监听与关闭：app.listen、HTTP Server与优雅退出](./09-HTTP框架与模块基础/24-监听与优雅退出.md)
- [事件发布与监听：EventEmitter与@OnEvent](./09-HTTP框架与模块基础/25-事件发布与监听.md)
- [异步事件：emitAsync、错误与关停边界](./09-HTTP框架与模块基础/26-异步事件与关停.md)

### 08-请求与生命周期

[阶段说明与验收](./08-请求与生命周期/index.md)

- [Middleware：请求进入处理链之前](./08-请求与生命周期/01-Middleware请求链.md)
- [Singleton scope：共享实例与状态边界](./08-请求与生命周期/02-Singleton作用域.md)
- [Request scope：请求上下文与依赖传播](./08-请求与生命周期/03-Request作用域.md)
- [Transient scope：按消费者创建实例](./08-请求与生命周期/04-Transient作用域.md)
- [自定义参数装饰器：提取上下文与信任边界](./08-请求与生命周期/05-自定义参数装饰器.md)

配套真实 Nest DI 与 HTTP 实验在知识库 API 下载包的 labs/lifecycle。根目录 npm ci 后进入该目录，npm test 先严格编译再检查五项行为，三种作用域用构造计数比较，不冒称手工模拟为容器实验。

### 02-核心能力

[阶段说明与验收](./02-核心能力/index.md)

- [DTO 与 ValidationPipe](./02-核心能力/01-DTO与ValidationPipe.md)
- [Pipe 参数转换与边界](./02-核心能力/02-Pipe参数转换.md)
- [Guard 认证边界](./02-核心能力/03-Guard认证边界.md)
- [Interceptor 响应与耗时](./02-核心能力/04-Interceptor响应与耗时.md)
- [Filter 统一异常响应](./02-核心能力/05-Filter统一异常.md)
- [配置与启动校验](./02-核心能力/06-配置与启动校验.md)

### 03-工程化

[阶段说明与验收](./03-工程化/index.md)

- [SQLite 与真实持久化](./03-工程化/01-SQLite与持久化.md)
- [迁移、索引与事务](./03-工程化/02-迁移索引与事务.md)
- [密码与 JWT 认证](./03-工程化/03-密码与JWT认证.md)
- [资源归属与越权防护](./03-工程化/04-资源归属与越权防护.md)
- [OpenAPI 交互文档](./03-工程化/05-OpenAPI交互文档.md)
- [单元、集成与端到端测试](./03-工程化/06-单元集成与端到端测试.md)

### 04-项目实战

[阶段说明与验收](./04-项目实战/index.md)

- [知识库需求与完整启动](./04-项目实战/01-知识库需求与完整启动.md)
- [文章 CRUD 与仓库链路](./04-项目实战/02-文章CRUD与仓库链路.md)
- [搜索分页与数据契约](./04-项目实战/03-搜索分页与数据契约.md)
- [队列与后台任务](./04-项目实战/04-队列与后台任务.md)
- [部署、健康检查与退出](./04-项目实战/05-部署健康检查与退出.md)
- [项目验收与演进](./04-项目实战/06-项目验收与演进.md)

### 05-高级进阶

[阶段说明与验收](./05-高级进阶/index.md)

- [动态模块与异步 Provider](./05-高级进阶/01-动态模块与异步Provider.md)
- [生命周期与并发状态](./05-高级进阶/02-生命周期与并发状态.md)
- [路由契约与接口版本](./05-高级进阶/03-路由契约与接口版本.md)
- [测试替换与外部协议](./05-高级进阶/04-测试替换与外部协议.md)

### 07-企业架构

[阶段说明与验收](./07-企业架构/index.md)

- [Prisma Client：从Schema生成到受权查询](./07-企业架构/01-PrismaClient与查询.md)
- [Prisma 事务：tx边界、回滚与并发冲突](./07-企业架构/02-Prisma事务与并发.md)
- [DDD：统一语言、聚合与业务不变量](./07-企业架构/03-DDD领域模型.md)
- [Clean Architecture：用端口隔离框架与数据库](./07-企业架构/04-Clean依赖倒置.md)
- [Outbox：业务提交与可靠投递之间的桥](./07-企业架构/05-Outbox可靠事件.md)
- [Saga：跨服务步骤与可恢复补偿](./07-企业架构/06-Saga补偿流程.md)
- [SaaS 多租户：主体、成员关系与查询范围](./07-企业架构/07-SaaS租户隔离.md)
- [RBAC：角色到动作的显式映射](./07-企业架构/08-RBAC角色权限.md)
- [ABAC：主体、资源与环境的策略判断](./07-企业架构/09-ABAC属性策略.md)
- [WebSocket Gateway：握手、消息与房间权限](./07-企业架构/10-WebSocket双向通信.md)
- [定时任务：时区、重叠与幂等执行](./07-企业架构/11-定时任务与唯一执行.md)
- [对象存储：受权对象键与短期上传URL](./07-企业架构/12-对象存储与短期URL.md)

### 06-AI Chat与Agent

[阶段说明与验收](<./06-AI Chat与Agent/index.md>)

- [ModelProvider 与 AI 架构](<./06-AI Chat与Agent/01-ModelProvider与AI架构.md>)
- [ChatService 与会话预算](<./06-AI Chat与Agent/02-ChatService与会话预算.md>)
- [Controller SSE 与取消](<./06-AI Chat与Agent/03-Controller-SSE与取消.md>)
- [认证、DTO 与工具权限](<./06-AI Chat与Agent/04-认证DTO与工具权限.md>)
- [AgentService 工具循环](<./06-AI Chat与Agent/05-AgentService工具循环.md>)
- [AI 项目验收与部署边界](<./06-AI Chat与Agent/06-AI项目验收与部署边界.md>)

## 完成标准与边界

每课运行后主动制造一个失败，记录哪层拒绝、数据是否改变、资源是否释放。接口核对状态、类型、权限和持久提交；流必须读到done，取消和提前EOF不当成功。完整项目从干净目录重建、当前测试、重启读回、跨用户拒绝、事务回滚、备份恢复形成闭环。

架构课内存模拟不冒称分布式持久恢复，云存储默认只本地签名，多进程与生产恢复未实测不能扩张结论；单次短样本不是负载或安全审计。运行时参考[Node](../node/index.md)，原理拓展[AI](../ai/index.md)与[Agent](../agent/index.md)。缓存、队列和锁基础见[Redis](../redis/index.md)，部署环境见[运维](../operations/index.md)。

官方来源在frontmatter记录，版本以锁文件和当前文档为准；Nest部分旧techniques已迁到application/data，本路线使用已核对路径。

