---
title: "Link：客户端导航与预取"
description: "区分完整刷新、软导航、预取与路由状态，正确选择链接和按钮。"
track: nextjs
stage: 01-入门与路由
order: 5
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/components/link
---

# Link：客户端导航与预取

<MechanismDiagram id="nextjs-nested-route-feedback" title="App Router：布局保留与等待错误边界" />

**读图：** 左侧由路由段形成 layout 与 page 树，在适用的客户端导航中，共用布局可以保留状态，变化的子段被替换。右侧是该段内的等待与错误处理：loading为相应子树建立等待反馈，error处理其覆盖子树的未捕获渲染错误，但不能捕获同一段自身 layout 抛出的错误；真正缺失由 notFound 控制流进入适用的缺失界面。pending、业务校验失败和异常是不同状态，不能统一送给错误页。

Link与普通a都能打开地址，为什么框架推荐内部导航用Link？前置是路由与layout。本课从文档刷新、软导航和预取三种行为建立区别，目标是保留正确URL和可访问语义，而不是把所有点击都改成router.push。

## 浏览器导航与框架导航

普通文档导航通常重新请求页面文档，当前内存与组件状态可能重建。Next Link为内部路由提供客户端导航能力，可以获取RSC相关输出并更新变化子树，保留共享布局。用户仍应看到真实href，才能复制、另开标签或用键盘操作。

软导航不是“完全不用服务器”。目标页面可能需要新的服务端数据和RSC输出；缓存与预取可能减少等待，但网络、权限和失败仍存在。不能因为地址切换很快就推断每个目标已经在浏览器里完整执行。

## 完整小例子

在任意page里使用下面组件，运行npm run dev并访问页面：

```tsx
import Link from 'next/link';
export default function NavigationExample() {
  return <section>
    <h1>选择一个页面</h1>
    <nav aria-label="学习入口">
      <Link href="/notes">我的笔记</Link>
      <Link href={{ pathname: '/notes', query: { q: 'react' } }}>搜索React</Link>
      <a href="https://nextjs.org/docs" target="_blank" rel="noreferrer">官方文档</a>
    </nav>
  </section>;
}
```

预期内部链接可以复制地址并导航到对应查询，外部文档新开标签。搜索值由URL结构表达，不手工拼未经编码的字符串。标题和表单内容应正常转义，不用dangerouslySetInnerHTML生成导航。

## 预取何时发生

Link可能在进入视口或交互时预取目标数据，具体范围与静态/动态路由、loading边界、缓存模式和环境有关。开发服务不等于生产预取策略，测试预取需在build/start条件下观察Network。不要以本机dev没请求就断言Link不预取。

预取会带来带宽和服务器读取成本。对敏感、昂贵或大量列表链接可以按实际需求关闭或调整；即使预取发生，也必须执行相应授权，不能把浏览器“只是提前看一下”当跳过权限的理由。动作变更不应放在GET页面渲染过程中。

## 链接与按钮各有语义

去某地址用Link或a，提交表单、打开对话框和切换本地状态用button。把div加onClick再手写跳转，往往丢键盘与链接功能。禁用按钮也不代表服务器入口安全，Action和API依旧需要独立校验。

需要在成功写入后导航时，服务端redirect通常能与变更流程清楚连接；客户端根据交互调用router.push也可以，但只能使用受控站内目标。不能把不可信完整URL交给路由执行，避免开放重定向或危险协议。

## URL状态与返回

项目搜索使用GET表单，q保存在URL，直接打开、刷新与后退可以恢复搜索。这比仅放useState更适合作为可分享查询。详情URL用稳定id，不能用当前列表下标，否则排序改变后指向另一条记录。

浏览器前进后退、滚动恢复与加载更多状态也要一起设计。框架处理很多导航工作，但应用自己的分页、过滤和草稿仍需可恢复来源。不能用一次点击通过就宣称所有历史导航已验收。

## 失败与加载反馈

目标路由慢时，loading或Suspense应给出真实等待状态。目标不存在用not-found，读取异常用error；不要让Link点击后永远静默。预取成功后权限变化，也不能把旧缓存当永久授权；写操作仍在服务器检查当前主体。

如果希望跳到页面内锚点，使用正确id和链接，不把hash当服务端资源身份。页面导航、查询参数与文档锚点在同一URL中各司其职，组合时保留已有参数，避免一个控件覆盖其他状态。

## 练习与验收

在列表增加一个q=react链接，直接复制到新标签验证同一搜索，再浏览器后退。用生产模式观察预取与实际点击请求，记录环境，不把dev结果推广。验收能区分文档、软导航、预取和本地状态，正确选择链接或按钮，并知道导航快速不代表无需权限或服务器。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/components/link) · [阶段](./index.md) · [路线](../index.md)。

[上一课：layout：共享外壳与导航状态](./04-layout布局.md) · [下一课：动态路由：params与searchParams](./06-动态路由.md)
