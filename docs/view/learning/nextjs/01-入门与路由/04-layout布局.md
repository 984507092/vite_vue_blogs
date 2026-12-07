---
title: "layout：共享外壳与导航状态"
description: "构建根布局与嵌套工作台，理解共享、保留状态和布局不能替代逐次授权。"
track: nextjs
stage: 01-入门与路由
order: 4
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/layouts-and-pages
---

# layout：共享外壳与导航状态

<MechanismDiagram id="nextjs-nested-route-feedback" title="App Router：布局保留与等待错误边界" />

**读图：** 左侧由路由段形成 layout 与 page 树，在适用的客户端导航中，共用布局可以保留状态，变化的子段被替换。右侧是该段内的等待与错误处理：loading为相应子树建立等待反馈，error处理其覆盖子树的未捕获渲染错误，但不能捕获同一段自身 layout 抛出的错误；真正缺失由 notFound 控制流进入适用的缺失界面。pending、业务校验失败和异常是不同状态，不能统一送给错误页。

每个笔记页面都有顶部导航，如果复制到每个page里，修改和状态保留都难以管理。前置是App Router目录与React children。本课讲layout的共享外壳、嵌套与导航生命周期，并特别说明“布局检查过登录”为什么不能代替每次数据访问授权。

## 布局是路由树的一层

根app/layout.tsx包含html和body，设置全站外壳。notes/layout.tsx包住/notes、新建、详情和编辑页面，提供工作台工具栏。children代表当前路由子树，不是框架替你传入所有业务数据；数据读取仍由明确组件负责。

共享布局在导航时可以保留状态，不需要每次整页卸载。这个特性帮助导航栏、表单外壳和客户端状态连续，但也意味着不能假设每次路径变化都会重新执行同一布局里的任意逻辑。依赖当前页面查询或授权的操作，应该在对应入口再次确认。

## 最小根布局

下面是可独立用于小实验的app/layout.tsx；完整项目还包含CSS、metadata和跳过导航链接。保存后运行npm run dev：

```tsx
import Link from 'next/link';
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="zh-CN"><body>
    <header><Link href="/">首页</Link><Link href="/notes">笔记</Link></header>
    <main>{children}</main>
    <footer>学习实验</footer>
  </body></html>;
}
```

预期各页面显示同一外壳。不要给每个嵌套layout再写一组html/body；根文档结构和业务区块不同。页面里也避免嵌套多个main，使用section/article表达内容区，保证键盘和辅助技术能找到主内容。

## 项目里的嵌套布局

notes/layout调用requireUser显示当前用户，并提供退出Action。每个读取page和写入Action也调用requireUser，再按owner读写。这是有意重复的安全边界，不能因为布局已经出现Alice名字，就相信任何Action调用都属于Alice。

服务端函数可以被独立HTTP调用，客户端也可能直接访问API；布局只管理UI树，不是所有入口的统一防火墙。真正权限放在数据访问与变更边界，布局负责提供友好导航和尽早重定向，两种职责互补。

## 保留状态与重新挂载

layout的共享性不表示任何状态永远保留。路径跨越不同根布局、完整刷新或组件key变化都可能重建。需要跨刷新保留的搜索放URL，重要草稿需明确本地或服务端存储，不能把布局内存当持久数据库。

template与layout有不同重挂载语义，当前项目不需要模板机制。先用layout满足共享外壳；只有真正需要每次导航重新初始化的界面，再查对应约定。不要为修复一个状态问题把全站都强行重挂载，可能丢失焦点和未保存输入。

## 数据与交互怎样组合

Server布局可以读取会话，再渲染Client按钮或表单。Client子组件需要的props应尽量小，不能把整个会话token或仓库实例传入。children插槽可以组合服务器生成的内容，不代表Client组件能够直接导入服务器文件。

某些全局Provider需要use client，可在局部Provider中包children，让外层布局继续服务端执行。不要为了放一个主题开关把根layout及所有依赖全部标成client，这会扩大浏览器包和环境风险。

## 错误边界的位置

嵌套error边界不一定捕获同段layout自身的错误，因为它处在相应布局内的子树中。布局读取失败的处理需要考虑更上层边界，不能以为在notes/error.tsx写了reset就覆盖根文档任何故障。预期未登录用redirect，不伪装成异常页面。

重定向是框架控制流，不要在包住全部逻辑的catch里吞掉。项目将需要成功跳转的redirect放在业务捕获之后，使输入错误可以反馈，框架导航仍按约定执行。

## 练习与验收

给notes布局加入一个小型Client计数器，在列表与详情之间导航并记录状态，再完整刷新比较。直接调用API确认没有会话仍401，证明布局不是权限入口。验收能画出根布局、工作台布局与page，解释共享外壳、状态生命周期和逐次授权的关系。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/layouts-and-pages) · [阶段](./index.md) · [路线](../index.md)。

[上一课：App Router：目录、路由段与page入口](./03-AppRouter与page.md) · [下一课：Link：客户端导航与预取](./05-Link导航.md)
