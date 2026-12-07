---
title: "Streaming：Suspense分段到达"
description: "用真实慢片段观察外壳与内容，区分网络块、React边界与缓存。"
track: nextjs
stage: 03-渲染与数据
order: 16
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/fetching-data
---

# Streaming：Suspense分段到达

<MechanismDiagram id="react-suspense-retry-boundary" title="Suspense：挂起、边界反馈与重试" />

**读图：** 左列是在受支持的数据或代码加载方案下渲染子树，尚未就绪时让最近合适的 Suspense 边界处理等待。右列区分首次 fallback 与过渡中可能保留已有界面的策略。图中错误边限定为客户端渲染或客户端重试仍失败时交给错误边界。流式服务器渲染中的某些子树错误可先输出最近 Suspense 的 fallback，客户端再尝试渲染；不能把服务器首次错误直接等同于最终错误页。普通 Effect 请求仍需自行管理 loading。

一个页面只有推荐区域慢，是否必须整页等待？前置是Server组件与loading。Streaming让服务器分段发送可用UI，Suspense定义等待边界；本课用项目/lab观察真实输出，区分React边界、网络分块与浏览器可见时间。

## 边界决定能先显示什么

服务器可先发送外壳与fallback，再在异步子组件完成时发送其结果。若父page在返回任何树前就await所有慢数据，局部Suspense没有机会先展示。慢工作要放在对应异步子组件中，边界才表达独立等待。

这不是任意async函数自动流式化。布局、数据依赖、代理缓冲和运行模式共同影响输出。一个网络chunk也不等于一个React组件，传输可以拆分或合并；业务不应按字节块猜UI边界。

## 项目中的完整实验

/lab包含客户端Counter与服务端SlowPanel。核心结构如下，完整文件在app/lab/page.tsx：

```tsx
import { Suspense } from 'react';
import { connection } from 'next/server';
import { setTimeout as delay } from 'node:timers/promises';
async function SlowPanel() {
  await connection();
  await delay(500);
  return <p>服务端慢片段完成</p>;
}
export default function Page() {
  return <section><h1>先看到外壳</h1>
    <Suspense fallback={<p role="status">片段等待中…</p>}><SlowPanel /></Suspense>
  </section>;
}
```

启动dev访问/lab，观察标题、等待和最后文本；生产build/start再观察，记录模式。connection让片段在请求阶段执行，delay只模拟有界慢操作，500ms不保证用户正好在这一时刻看见内容。

## 流式与水合不同

服务器片段到达可以更新展示，但客户端交互仍需相应JavaScript水合。Counter可能在慢片段之前可用，也可能受网络和代码加载影响。不能用“文字出现了”证明所有按钮已可交互。

Server组件输出不需要把同一文件读取代码下载到浏览器；Client组件代码则用于交互。Streaming改变交付时机，RSC改变组件执行与组合协议，hydration改变客户端接管，它们是可组合但不同层。

## 错误与HTTP头

一旦响应头已发送，就不能像尚未开始时随意改HTTP状态。慢片段失败或notFound可能通过流中控制信息和边界UI表达，而网络状态仍是已发送值。API消费者若需要明确状态，使用独立Route Handler，不靠解析页面文案判断成功。

权限和输入检查尽量在敏感内容发送前完成。不能先流出私有正文，再发现用户无权并显示错误。流式让早输出更容易，也要求更清楚的安全与错误边界。

## 代理与部署会影响观察

反向代理缓冲、压缩和CDN策略可能把分段攒起来，浏览器也有自己的处理。localhost成功观察不等于生产相同。部署时用真实链路测首段、后续段与中断，不只检查服务器日志说yield过。

服务端Node响应流与SSE不是同一协议。Streaming页面由React/Next管理，不能把其内部标记当业务SSE事件。需要模型聊天流时另设计Route Handler协议、媒体类型、取消和完成标记。

## 数据与资源生命周期

用户离开页面后，底层请求是否取消取决API与信号连接。Suspense本身不撤销数据库写或任意后台任务，渲染阶段也不应进行不可重复变更。给网络读取合理超时，确保失败能进入边界，不让fallback永久存在。

不要为了制造“高级流式效果”把每个小段都独立请求。边界太细可能增加调度与视觉跳动。按用户任务分组，保留稳定布局与可访问等待说明，实际量测收益。

## 练习与验收

把慢读取移到父page顶层await，对比外壳何时出现，再恢复局部边界。模拟片段抛错，记录UI和HTTP状态，并说明是否响应已开始。验收能区分边界、字节chunk与水合，明确本地观察和生产代理验收是两份证据。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/fetching-data) · [阶段](./index.md) · [路线](../index.md)。

[上一课：SSG：构建时输出与动态参数](./15-SSG预渲染.md) · [下一课：Hydration：让初始界面具备交互](./17-hydration水合.md)
