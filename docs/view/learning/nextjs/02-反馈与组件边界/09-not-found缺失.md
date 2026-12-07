---
title: "not-found：资源缺失与信息边界"
description: "将不存在与无权读取映射为一致缺失，理解流式响应状态的限制。"
track: nextjs
stage: 02-反馈与组件边界
order: 9
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/functions/not-found
---

# not-found：资源缺失与信息边界

<MechanismDiagram id="nextjs-nested-route-feedback" title="App Router：布局保留与等待错误边界" />

**读图：** 左侧由路由段形成 layout 与 page 树，在适用的客户端导航中，共用布局可以保留状态，变化的子段被替换。右侧是该段内的等待与错误处理：loading为相应子树建立等待反馈，error处理其覆盖子树的未捕获渲染错误，但不能捕获同一段自身 layout 抛出的错误；真正缺失由 notFound 控制流进入适用的缺失界面。pending、业务校验失败和异常是不同状态，不能统一送给错误页。

一个地址不存在，与用户没有权限读取，都不应该直接展示堆栈。前置是动态参数和会话。本课解释notFound控制流、not-found页面和资源存在性边界，也说明流式响应已经开始后HTTP状态可能不能再改。

## notFound是框架控制流

在服务器页面读取资源后，若没有可展示内容，调用next/navigation的notFound。框架在相应边界展示not-found UI，并处理相关元信息。不要只return null让用户看到空白，也不要将缺失当通用500错误。

notFound通过抛出特殊控制信号结束当前渲染。把它包进catch并转成“服务器错误”，会破坏语义。项目只捕获仓库明确缺失错误后调用notFound，其他异常继续抛到error，保持数据故障与资源缺失区别。

## 完整动态页面模式

在项目详情页可看到同样结构。下面保存为概念示例时，仓库路径按实际目录调整；真实可运行入口是/notes/[id]：

```tsx
import { notFound } from 'next/navigation';
import { repository, requireUser } from '../../../src/lib/server';
import { hasRepositoryCode } from '../../../src/core/repository';
export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const owner = await requireUser();
  let note;
  try { note = await repository.get(owner, (await params).id); }
  catch (error) {
    if (hasRepositoryCode(error, 'NOTE_NOT_FOUND')) notFound();
    throw error;
  }
  return <article><h1>{note.title}</h1><p>{note.body}</p></article>;
}
```

项目app/not-found.tsx提供返回笔记链接。用Alice创建后，把id交给Bob访问，Bob得到同样的缺失界面；API返回404。它不意味着数据库没有记录，而是当前主体没有这份可见资源。

## 为什么不总返回403

403可明确表达已知资源但无权限，适合一些可公开存在性的业务；私有笔记则可统一404，减少攻击者枚举用户资源。选择取决产品契约，不是所有系统都必须隐藏存在性。但无论返回哪种状态，都不能先把正文发给客户端再隐藏。

项目仓库查询同时匹配owner与id，服务器组件只取得受权记录。菜单过滤、按钮不出现、前端router拦截都不是授权替代。直接HTTP调用也必须遵守同一范围。

## HTTP状态与流式边界

服务器尚未发送响应头时，可返回相应404；流式内容已经开始后，HTTP状态可能保持已发出的200，而页面仍显示缺失。不能只用“浏览器看到404文案”证明网络层状态，也不能因为状态200就断言没有执行notFound。

重要API应使用明确Response状态；页面则同时检查UI、元信息与网络行为，记录是否流式。搜索引擎与代理如何处理也与实际响应有关，不能把客户端路由显示当完整HTTP语义。

## not-found与error的区别

缺失是可预期结果，数据库损坏或读取权限故障通常是异常。若把任何catch都notFound，会把系统故障伪装成内容不存在，用户可能重复创建或误删。仓库错误使用稳定code区分，开发热更新或多bundle时不只依赖某个类实例身份。

无效id也可以提前归为缺失或输入错误，但不能绕过owner检查。文件路径固定，id不参与磁盘路径拼接，这减少了路径穿越面。将资源标识与存储路径分离是设计选择，不是框架自动保护。

## 缺失界面的可用性

告诉用户可以返回列表、重新搜索或登录，避免死路。不要暴露“属于Alice的笔记存在”这类信息。保留站点导航和标题层次，缺失页也应该可键盘操作。

完整刷新、直接打开、站内导航都要验证，不只从列表点进去。路径错拼、记录被另一个操作删除、权限变化，都可能在同一个UI入口发生，反馈应保持一致。

## 练习与验收

创建、读取、删除同一记录，再访问旧URL，确认缺失。用Bob访问Alice记录，核对API404与页面无正文。另制造坏JSON，确认进入error而非not-found。验收能说明notFound控制流、存在性策略和已开始流式响应的状态限制，避免把UI文案当唯一证据。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/functions/not-found) · [阶段](./index.md) · [路线](../index.md)。

[上一课：error：错误边界与恢复](./08-error错误.md) · [下一课：Server组件：靠近数据的UI](./10-Server组件.md)
