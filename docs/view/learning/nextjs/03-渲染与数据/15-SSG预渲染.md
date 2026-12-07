---
title: "SSG：构建时输出与动态参数"
description: "解释静态预渲染、generateStaticParams及部署后更新，防止私有数据进入公共产物。"
track: nextjs
stage: 03-渲染与数据
order: 15
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/functions/generate-static-params
---

<MechanismDiagram id="nextjs-render-timing" title="构建预渲染与按请求渲染" />

**读图：** 公开稳定内容可在构建时预渲染，产物交给后续请求复用；依赖当前Cookie的笔记按请求验证身份并读取。两条路径都可以包含Client交互与相应HTML/RSC输出，Server组件不等于永远SSR，静态页面也不等于没有JavaScript。数据缓存和路由输出复用是另外的层。

# SSG：构建时输出与动态参数

内容长期不变时，每次请求都读同样数据没有必要。前置是路由与SSR。本课解释构建时预渲染、动态参数生成和部署后更新，重点是不把“静态”理解为不用React，也不把私有笔记意外写入公共构建产物。

## SSG把部分工作提前

静态生成在构建或相应预渲染阶段产生可复用输出，适合公开、稳定且不依赖当前用户的内容。浏览器仍可加载Client组件并水合，所以静态页也能有计数、主题或本地交互。静态描述数据与输出准备时机，不意味着只有纯HTML没有JavaScript。

首页是公开介绍，项目build会显示静态标记；私有notes读取cookies，按需渲染。构建输出是当前版本与配置的观察，升级或加入动态依赖后需要重新确认，不能把某个文件名永久标为静态。

## 完整静态参数实验

建立app/topics/[slug]/page.tsx，使用写死的公开主题，启动dev可访问，build时可观察预生成：

```tsx
import { notFound } from 'next/navigation';
const topics = new Map([['react', 'React基础'], ['next', 'Next机制']]);
export function generateStaticParams() {
  return [...topics.keys()].map(slug => ({ slug }));
}
export const dynamicParams = false;
export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const title = topics.get((await params).slug);
  if (!title) notFound();
  return <article><h1>{title}</h1><p>构建时已知的公开内容。</p></article>;
}
```

预期react与next显示标题，其他slug缺失。这里的generateStaticParams列的是可生成路径，dynamicParams:false限制未列出的段。它不读取用户会话，不调用外部网络，便于观察路由机制而不是受服务可用性干扰。

## 构建时执行的边界

构建服务器需要访问生成所需的数据。若依赖私有生产数据库、外网字体或秘密，构建环境就增加网络和权限要求。项目避免运行时依赖在线字体，笔记内容不参与公共静态生成，降低重建和隐私风险。

不要把构建时读取的环境变量当运行时动态配置。NEXT_PUBLIC_值通常被写入客户端产物，部署时仅改容器环境不保证更新。内容、配置和产物版本需要一起管理，才能解释线上页面到底来自哪次构建。

## 部署后的新内容

generateStaticParams不是每次写入自动重跑的数据库订阅。新增公开内容后，可能需要重新构建或使用相应动态回退与失效策略。ISR与按需revalidate还有独立语义，不能把SSG一句话包办所有更新。

如果页面允许按请求生成未列路径，要审查数据来源和缓存范围。不是把dynamicParams打开就自动有正确404、权限和资源上限。用户可控slug仍需要验证，并且不要直接拼成任意文件路径。

## 静态产物的权限风险

构建产物可被CDN或静态服务器复用。若把Alice的正文静态生成到公开路径，即使后续Client隐藏，也已泄漏。私有数据必须在受权请求范围处理，缓存和产物中不能混用用户。

metadata、开放图预览和站点地图也可能公开信息。私有笔记项目用通用标题与noindex降低意外公开，但noindex不是鉴权；真正保护仍是服务器会话和owner过滤。

## 性能与可用性取舍

预渲染减少请求时计算，通常有助于稳定交付公开内容，但并不保证任何页面都更快。客户端包、图片、网络和水合仍影响体验；大量路径也可能延长构建。按真实内容规模测构建时间与产物，而不只看一个demo。

静态输出不适合所有服务器能力。Action、会话和文件写入需要运行环境，不能把完整项目设置静态export后期待它们继续工作。部署课会明确长驻Node与静态托管的能力差别。

## 练习与验收

增加一个公开topic并重建，观察新路径进入产物；再访问未列路径验证缺失。比较首页与/notes构建标记，说明为何私有页面不能同样预生成。验收能解释generateStaticParams、dynamicParams与更新时机，列出静态构建可能泄漏哪些用户信息。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/functions/generate-static-params) · [阶段](./index.md) · [路线](../index.md)。

[上一课：SSR：每次请求的数据与HTML](./14-SSR按需渲染.md) · [下一课：Streaming：Suspense分段到达](./16-streaming流式.md)
