---
title: HTTP 框架与模块基础
description: 分清 Express、Fastify、Python FastAPI 与 Nest，逐个运行路由、请求处理、DI、模块和反射实验。
track: nest
stage: 09-HTTP框架与模块基础
order: 9
date: 2026-12-04
---

# HTTP 框架与模块基础

这是可先读的基础补充阶段，保留已有课程路径。已经会 Node 的函数、Promise 与 HTTP，就可以从这里认识框架，再回到前八阶段深入。Fastify 是 Node HTTP 框架；FastAPI 是 Python ASGI 框架；Nest 的 HTTP 适配器连接 Express 或 Fastify，不能把三个相似名称混用。

## 按顺序学习

1. [Express 是什么](./01-Express是什么.md)
2. [Express 服务与路由](./02-Express服务与路由.md)
3. [Express 中间件](./03-Express中间件.md)
4. [Express 异步与错误](./04-Express异步与错误.md)
5. [Fastify 是什么](./05-Fastify是什么.md)
6. [Nest ExpressAdapter](./06-NestExpressAdapter.md)
7. [Nest FastifyAdapter](./07-NestFastifyAdapter.md)
8. [FastAPI 是什么：Python 对照](./08-FastAPI是什么.md)
9. [FastAPI 路由与请求校验](./09-FastAPI路由与请求校验.md)
10. [FastAPI sync def 与 async def](./10-FastAPI同步与异步.md)
11. [请求生命周期、请求体与响应](./11-请求生命周期与正文响应.md)
12. [Nest 装饰器执行与反射](./12-Nest装饰器执行与反射.md)
13. [Controller 控制器](./13-Controller控制器.md)
14. [Service 与 Provider](./14-Service与Provider.md)
15. [Module 四种配置关系](./15-Module配置关系.md)
16. [FeatureModule 与共享模块](./16-FeatureModule与共享模块.md)
17. [同步与异步 Provider、服务读写](./17-同步异步Provider与读写.md)
18. [装饰器工厂与自定义元数据](./18-装饰器工厂与元数据.md)
19. [@Global模块：导入、导出与实例边界](./19-Global全局模块.md)
20. [全局Pipe：useGlobalPipes与APP_PIPE](./20-全局Pipe.md)
21. [全局Guard：useGlobalGuards与APP_GUARD](./21-全局Guard.md)
22. [全局Filter：useGlobalFilters与APP_FILTER](./22-全局Filter.md)
23. [全局Interceptor：useGlobalInterceptors与APP_INTERCEPTOR](./23-全局Interceptor.md)
24. [监听与关闭：app.listen、HTTP Server与优雅退出](./24-监听与优雅退出.md)
25. [事件发布与监听：EventEmitter与@OnEvent](./25-事件发布与监听.md)
26. [异步事件：emitAsync、错误与关停边界](./26-异步事件与关停.md)

## 完整实验

下载 [HTTP 框架实验包](/learning/http-frameworks-lab.zip)。Node 根目录 `npm ci`、`npm test`、`npm run lessons`；Python 子目录 `uv sync --frozen`、`uv run --frozen pytest -q -p no:cacheprovider`。Node 24、Nest 12.6.3、TS 5.9.3、Express 5.3.0、Fastify 5.12.8；Python 本次 3.12.13，FastAPI 0.165.1。两种环境独立锁定，不把 Python 装进 Node 依赖。

课中的完整观察脚本对应包内 lessons 或 python 文件；它们调用同包真实应用，启动、请求、断言并关闭。src 内保留完整实现，可结合代码片段学习，不需要自己补 TODO。Express/Fastify/Nest 测试实际经过环回 TCP；Python TestClient 与 ASGITransport 不经过 Uvicorn/TCP，验收范围分别记录。

本阶段共26课，Node配套23个可运行课例，另3个Python对照。全局组件对比APP_*与容器实例绑定，监听课实际检查端口释放，事件课使用@nestjs/event-emitter12.0.3；30项Node测试包括原10项与新增20项。事件只在当前应用内存中传播，没有持久消息和自动重试，教学凭据也不冒充完整账号系统。

[上一阶段：环境与基础](../01-环境与基础/index.md) · [路线总览](../index.md) · [从本阶段第一课开始](./01-Express是什么.md) · [下一阶段：请求与生命周期](../08-请求与生命周期/index.md)
