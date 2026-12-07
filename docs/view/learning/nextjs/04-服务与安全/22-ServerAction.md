---
title: "Server Action：表单变更与重新授权"
description: "把动作当公开服务器入口，验证字段、主体、版本和来源，再失效与重定向。"
track: nextjs
stage: 04-服务与安全
order: 22
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/guides/server-actions
---

<MechanismDiagram id="nextjs-action-security" title="Server Action的重新授权与变更" />

**读图：** 每次Action先读取当前会话，再检查可信Origin、字段与资源归属；仓库在变更边界比较revision，成功提交后再失效和跳转。预期校验或冲突返回表单错误，保留用户输入；不能在catch里吞掉redirect控制流。pending和确认弹窗改善交互，但不能替代服务器拒绝。

# Server Action：表单变更与重新授权

表单直接绑定服务器函数，看起来省掉fetch，但这不意味着函数只会被你渲染的按钮调用。前置是Server组件、会话与输入验证。本课把Server Action当公开变更入口，解释重新授权、返回错误、缓存失效与redirect的完整顺序。

## use server标记服务器可调用函数

Action文件顶部use server声明导出的异步函数作为服务器入口。表单提交时，框架把数据传到服务器执行，并能在一次交互中连接结果和UI更新。它不是把函数体发送浏览器，也不是隐藏函数名就无需认证。

每次调用仍要检查当前会话、资源归属、输入和业务条件。绑定id或隐藏revision属于客户端能触达的数据，不代表可信。恶意请求可能绕过正常UI，服务端必须按同一规则拒绝。

## 项目创建Action的结构

完整源码在app/actions.ts。下面是变更顺序的可读版本，字段解析与仓库共享：

```text
表单输入
→ requireUser确定主体
→ Origin策略
→ parseNoteInput验证
→ repository.create写入
→ revalidatePath列表
→ redirect详情
```

启动项目登录Alice，新建后进入详情；标题为空、正文超长或标签超限，返回FormState.error而不写入。Action返回的预期错误由useActionState展示，用户输入仍在表单中，不应全屏崩溃。

## 验证不能依赖HTML属性

required、maxLength帮助正常交互，但请求可以被直接构造。服务器仍trim、限制长度、拒绝未知字段并检查revision。表单标签字符串分割后必须限制数量与每项长度，不能仅限制整个输入框字符数。

Server Action请求体也有框架限额，项目设置64kb；Route Handler另有32KiB流式限额。两种入口的传输编码不同，不要以为一个配置覆盖全部。业务正文统一最多12000 UTF-8字节，客户端显示实际计数，常见中文约4000字；Action还为multipart字段与框架元数据留余量。业务字段上限还应与文件容量一致，避免合法请求累计写出不可读仓库。

## 重新授权与安全读取

编辑Action先requireUser，再repository.update(owner,id,revision,fields)。布局之前显示登录，只是UI，不负责这次独立调用。注销后旧页面还在，也不应继续写；会话过期要在入口重新确认。

归属和版本在仓库变更队列内检查，减少读后无条件写的竞争。若版本不匹配，给出重新加载建议，不静默覆盖。服务端绑定参数能减少正常表单字段，却不取消权限核对。

## 错误与redirect的边界

redirect会通过框架控制流结束执行。若catch包住包括redirect的整个函数，可能把成功导航变成错误反馈。因此项目只捕获业务验证和保存，成功后在捕获外失效与跳转。notFound等控制流同样不能随意吞掉。

数据库或文件写已成功，但响应丢失时，调用者可能不知道结果。Action不自动保证幂等；新增可产生重复记录，生产需操作编号与确认策略。pending禁按钮只是减少普通重复点击，不是服务器恰好一次证明。

## 与Route Handler怎样选择

同一React应用的表单变更可用Action，外部HTTP客户端适合Handler。它们都应复用核心校验、会话和仓库规则。不要让API允许任意owner，Action却过滤，或者两者revision语义不同。

文件传输、大型流和专门协议可能更适合Handler。Action也不是通用任务队列，长任务、外部审批和可恢复作业需要额外状态与调度，不能让一个请求无限等待。

## 练习与验收

用UI验证正常保存与错误提示，再用直接HTTP或测试构造旧revision、无会话和跨用户。记录数据是否改变。验收能解释Action入口、客户端字段与服务器权威，指出redirect位置、失效时机及幂等限制，不以“函数在服务器”替代安全设计。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/guides/server-actions) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Route Handler：HTTP输入输出契约](./21-RouteHandler.md) · [下一课：会话：签名Cookie与资源归属](./23-会话鉴权.md)
