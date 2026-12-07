---
title: "App Router：目录、路由段与page入口"
description: "从文件到URL建立映射，解释路由组、嵌套与服务端页面参数。"
track: nextjs
stage: 01-入门与路由
order: 3
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/project-structure
---

# App Router：目录、路由段与page入口

<MechanismDiagram id="nextjs-nested-route-feedback" title="App Router：布局保留与等待错误边界" />

**读图：** 左侧由路由段形成 layout 与 page 树，在适用的客户端导航中，共用布局可以保留状态，变化的子段被替换。右侧是该段内的等待与错误处理：loading为相应子树建立等待反馈，error处理其覆盖子树的未捕获渲染错误，但不能捕获同一段自身 layout 抛出的错误；真正缺失由 notFound 控制流进入适用的缺失界面。pending、业务校验失败和异常是不同状态，不能统一送给错误页。

为什么创建一个文件夹不会自动变成页面，而page.tsx会？前置是模块与React函数组件。本课从文件系统建立URL映射，理解App Router的路由段、公开入口和可共置文件，避免把业务目录、模块路径与浏览器地址混为一件事。

## 路由段与公开入口

app下面的文件夹通常形成路由段，只有相关page或route入口才公开对应资源。app/notes/page.tsx对应/notes，app/notes/new/page.tsx对应/notes/new。普通helper.ts放在旁边不会因此成为HTTP接口，模块可以共置但仍需遵守服务器/客户端依赖边界。

page返回页面UI，route定义Request/Response处理器；同一路由段不能让page与route同时争夺同一URL入口。目录不是Express路由表的逐行执行，框架在构建与运行时根据约定建立路由树。命名错误通常导致没有匹配页面，而不是自动寻找相近文件。

## 项目里的目录树

[下载项目](/learning/nextjs-lab.zip)后，查看下列实际结构：

```text
app/
  layout.tsx
  page.tsx
  login/page.tsx
  notes/
    layout.tsx
    page.tsx
    new/page.tsx
    [id]/page.tsx
    [id]/edit/page.tsx
  api/notes/route.ts
  api/notes/[id]/route.ts
```

/notes/某个id/edit会经过根layout、notes/layout和编辑page。API路由不套同样页面UI。页面可以直接调用受信任仓库，不需要服务器绕一圈请求自己的/api/notes；API用于外部HTTP消费者，两者共享核心规则而不是复制业务。

## 一个完整的额外页面

创建app/about/page.tsx，启动npm run dev后打开/about：

```tsx
import Link from 'next/link';
export default function AboutPage() {
  return <section>
    <h1>关于这份知识笔记</h1>
    <p>这是App Router中的独立页面。</p>
    <Link href="/notes">进入笔记</Link>
  </section>;
}
```

预期显示标题并可导航；终端会为新页面编译。文件必须默认导出组件，React组件名大小写与目录映射职责不同。单纯创建app/about/info.tsx不会公开/about/info，除非有相应入口渲染它。

## 路由组与组织结构

括号路由组例如(marketing)用于组织布局，不把括号名称加入URL。下划线私有文件夹用于明确排除路由组织。它们能帮助分区，不构成鉴权；即使某目录看起来私有，真正公开的Action或API仍需验证用户权限。

多个路由组如果最终映射到相同URL会冲突，不是按文件顺序选一个。不要把路由组当命名空间保护数据。复杂并行和拦截路由属于额外能力，当前项目先用清楚嵌套，避免刚入门就把目录树变成难以解释的技巧集合。

## 页面参数与版本

锁定版本中params和searchParams按异步接口处理，page可以async并await。静态目录没有参数，不需要人为添加Promise。动态段值是外部输入，不能直接当文件路径或授权证明；读资源时仍结合会话主体。

URL大小写、编码和空路径在部署代理下也可能影响路由。站内Link使用框架路径，静态资源放public时使用根URL，不能拿磁盘绝对路径发给浏览器。理解这三个路径空间，能减少Windows本机可用但线上失效的问题。

## 文件组织与依赖图

项目把纯规则放src/core，Next会话与仓库组合放src/lib/server，UI放app/components。server-only阻止服务器组合层被客户端依赖图误引用。文件放app外并不自动“仅服务器”，放app内也不代表全部发浏览器，执行环境由边界决定。

测试无需依赖路由目录来猜业务规则，核心仓库可直接验证。框架路由只负责把外部输入接到这些规则，让页面、Action和API保持一致，避免三个入口各自实现一套权限和校验。

## 练习与验收

增加about页面并给它一个内部链接，再创建普通helper验证它没有单独URL。画出/notes/id/edit的布局与page层次，解释/api/notes不需要页面布局。验收能区分目录段、page、route和普通模块，知道路由组不改变URL也不提供授权。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/project-structure) · [阶段](./index.md) · [路线](../index.md)。

[上一课：初始化：固定版本与独立运行环境](./02-初始化与版本.md) · [下一课：layout：共享外壳与导航状态](./04-layout布局.md)
