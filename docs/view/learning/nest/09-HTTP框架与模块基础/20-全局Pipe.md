---
title: "全局Pipe：useGlobalPipes与APP_PIPE"
description: "对比启动时绑定与模块Provider绑定，使用注入配置验证正文，说明全局范围与参数转换边界。"
track: nest
stage: 09-HTTP框架与模块基础
order: 71
date: 2026-12-04
sources:
  - https://docs.nestjs.com/pipes
  - https://docs.nestjs.com/fundamentals/custom-providers
---

# 全局Pipe：useGlobalPipes与APP_PIPE

<MechanismDiagram id="nest-request-pipeline" title="Nest 请求增强器的执行位置" />

**读图：** 沿左侧读请求进入顺序：Middleware 先运行，Guard 决定能否继续，Interceptor 包住后续处理，Pipe 转换或校验参数，然后才到 Handler。正常结果沿右侧经过 Interceptor 返回；Guard 提前拒绝时不会进入后面的拦截器和业务方法。未处理异常可交给匹配的 Filter，Filter 不会让失败请求自动回到 Handler 继续执行。APP_* 可由容器注入依赖，useGlobal* 也能绑定 app.get 取出的实例；手工 new 才需自行提供构造依赖。

## 学习目标

前置是DTO、Pipe、Provider与模块。本课让一项标题输入政策应用到相关HTTP参数，同时保留DI。目标是能解释useGlobalPipes与APP_PIPE分别在哪里绑定、谁创建实例，以及为什么不能说“启动文件里的全局Pipe永远不能注入”。两种方式都能工作，关键在实例是否真正由容器创建。

Pipe处理参数值的转换与验证，它不是网络正文解析器。JSON字节需要先由HTTP宿主解析，之后Pipe才看到某个值。设置标题长度不会限制整个请求接收字节；认证主体也不应从正文验证中凭空产生。全局表示绑定范围广，不表示每一种参数都应被同一规则改写。

## 原理图解

请求经过Guard与拦截器的前置部分后，到达参数Pipe，再进入处理器。Pipe抛错时处理器不执行，错误交给异常处理链。ConfiguredTitlePipe还检查metadata.type与metatype，只验证目标正文DTO，避免把查询参数、路径编号或无关接口当成标题对象。

## 两种注册都使用真实DI

src/global-app.ts中的ConfiguredTitlePipe通过构造注入GlobalSettings，读取titleLimit。module模式在根模块providers中注册类，再把APP_PIPE指向同一个实例；imperative模式先由容器取得实例，再传给应用。

```ts
providers: [
  ConfiguredTitlePipe,
  { provide: APP_PIPE, useExisting: ConfiguredTitlePipe },
]
```

```ts
app.useGlobalPipes(app.get(ConfiguredTitlePipe))
```

APP_PIPE加useClass也可以由容器创建，不过若还单独注册同一个类再用useClass，就可能创建两份。useExisting明确复用已有Provider。直接new一个无依赖ValidationPipe并传选项并非错误；有注入依赖的自定义Pipe若由你手工new，容器不会神奇补齐构造参数。也不要同时注册两种模式，除非明确想让规则执行两次。

## 验证规则的完整位置

ConfiguredTitlePipe只接受对象且仅title字段，必须是文本，trim之后一到titleLimit个代码单元。它返回干净对象，拒绝数字与额外字段；原始类型不是因为TypeScript声明就可信。完整类、导入和注册均在下载包src/global-app.ts，不需要读者自己补模块。

## 可运行实验与输出

下载[实验包](/learning/http-frameworks-lab.zip)，执行`npm ci`、`npm run build`后运行`node lessons/lesson-20.mjs`。课例依次验证APP_PIPE和useGlobalPipes，不手工创建Pipe。

```js
import assert from 'node:assert/strict'
import { createGlobalApp, GlobalExecutionState, GlobalSettings, TeachingAccessPolicy } from '../dist/src/global-app.js'
for (const mode of ['module', 'imperative']) {
  const app = await createGlobalApp(mode)
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const headers = { authorization: `Bearer ${app.get(TeachingAccessPolicy).credentialFor('reader')}`, 'content-type': 'application/json' }
    const send = title => fetch(`${base}/global/notes`, { method: 'POST', headers, body: JSON.stringify({ title }) })
    const valid = await send(' clean ')
    assert.deepEqual((await valid.json()).data, { title: 'clean' })
    const before = app.get(GlobalExecutionState).handlerCalls
    assert.equal((await send('x'.repeat(app.get(GlobalSettings).titleLimit + 1))).status, 400)
    assert.equal(app.get(GlobalExecutionState).handlerCalls, before)
    console.log(mode, 'injected global pipe verified')
  } finally { await app.close() }
}
```

预期两模式合法输入都清洗为clean，超长返回400，处理器计数不增加。响应外层由全局Interceptor包装，因此测试读取data；不能把这个外层误认为Pipe自己写了HTTP响应。

## 范围、取舍与故障

输入清洗也应是明确契约。删除空白可能适合标题，却不适合密码或签名原文；全局注册不应成为对所有文本无差别trim的理由。规则跟随目标DTO而不是猜测字段名字，才能保持各接口的业务含义。

使用APP_PIPE使注册随模块测试和依赖图一起管理，适合需要服务、配置的规则。启动绑定便于看清应用选项，但应保留容器实例来源。混合应用的HTTP、WebSocket和微服务入口存在配置继承差异，不能从本HTTP实验断言所有传输都已应用同一Pipe；需要按实际入口验证。

看到未验证值进入处理器时，检查是否用了真实DTO类、全局绑定是否发生在初始化前，以及metadata匹配是否排除了当前参数。看到无关路径也失败时，检查是否忽略metadata而把所有值当同一对象。不要关闭严格检查来躲问题，也不要用全局Pipe隐式读取当前用户修改输入归属。

练习分别发送数组、数字title、额外字段和边界长度，记录哪一步拒绝；再解释原始JSON语法坏为何发生在Pipe之前。验收给出两种注册的真实结果、处理器未运行证据与字节上限未覆盖的范围。参考：[Nest Pipes](https://docs.nestjs.com/pipes)。

[上一课](./19-Global全局模块.md) · [下一课](./21-全局Guard.md) · [阶段目录](./index.md)
