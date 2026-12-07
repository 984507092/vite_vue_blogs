---
title: "error：错误边界与恢复"
description: "区分预期表单错误、未捕获渲染异常和重试，保留安全诊断。"
track: nextjs
stage: 02-反馈与组件边界
order: 8
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/file-conventions/error
---

# error：错误边界与恢复

<MechanismDiagram id="nextjs-nested-route-feedback" title="App Router：布局保留与等待错误边界" />

**读图：** 左侧由路由段形成 layout 与 page 树，在适用的客户端导航中，共用布局可以保留状态，变化的子段被替换。右侧是该段内的等待与错误处理：loading为相应子树建立等待反馈，error处理其覆盖子树的未捕获渲染错误，但不能捕获同一段自身 layout 抛出的错误；真正缺失由 notFound 控制流进入适用的缺失界面。pending、业务校验失败和异常是不同状态，不能统一送给错误页。

数据文件损坏时，把页面显示为空列表会让用户误以为资料丢失。前置是React错误与服务器读取。本课使用error边界处理未预期失败，同时把表单校验这类预期错误留在可操作反馈中，避免所有问题都扔进同一个全屏红页。

## error边界负责渲染失败

路由段的error.tsx是Client组件，接收error和reset，提供局部恢复界面。它可以处理相应子树未捕获的渲染异常，不是所有事件回调和任意异步任务的全局catch。布局错误与边界层级也有关，同段error不一定包住同段layout自身。

预期错误例如标题为空、版本冲突、无权访问，应通过明确结果或框架控制流处理。用户可以修改输入的失败，适合表单旁反馈；程序或存储异常才进入安全的不可用状态。把异常吞成空数组，虽然页面不报错，却破坏数据真实性。

## 项目里的完整边界

app/notes/error.tsx可按下面结构理解，运行dev后在隔离数据文件中制造JSON损坏来观察，保留原文件不要覆盖真实资料：

```tsx
'use client';
import { useEffect } from 'react';
export default function NotesError({
  error, reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => { console.error('notes boundary', error.digest ?? error.name); }, [error]);
  return <section>
    <h1>笔记暂时无法读取</h1>
    <p>当前操作没有被当作成功，请检查本机服务后重试。</p>
    <button onClick={reset}>重新读取</button>
  </section>;
}
```

reset请求重试边界内容，不修复损坏磁盘、网络或错误代码。恢复数据后重试才可能成功。若同样输入必定失败，无限自动reset只会放大负载；提供明确手动入口与诊断关联更合适。

## 不把服务器秘密传给用户

生产环境的服务器错误详情可能被框架隐藏并提供digest，防止堆栈、文件路径和内部参数暴露。客户端不要假设error.message永远适合直接显示，也不把完整请求与密钥打印到日志。项目反馈使用固定说明，内部只记录有限类型或关联信息。

开发环境通常更详细，不能把dev错误页作为生产用户体验。验收要记录当前运行模式。日志与用户提示分别设计：前者帮助定位原因，后者说明操作未完成和下一步，不要求用户理解整个堆栈。

## Server Action里的预期错误

项目Action捕获InputError与版本冲突，返回{error}给useActionState，保留用户表单。成功后revalidatePath再redirect。redirect通过框架控制流结束，不能被包住全部代码的大catch误吞；代码将成功导航放在业务捕获之后。

事件回调里fetch失败也不会自动成为渲染错误边界的一部分，调用者需要处理或转成状态。error.tsx不是替代所有try/catch的开关。先确定错误属于渲染、表单变更还是后台任务，再选择所有者。

## 重试与副作用

读操作通常较容易重试，写操作结果未知时不能随意重新提交。服务端可能已经保存，只是响应丢失；版本、幂等和查询确认比重新点击十次更可靠。项目使用revision拒绝旧版本覆盖，但没有完整写入幂等账本，课程明确这一限制。

组件重渲染或边界重试不应自动重复外部副作用，因此渲染阶段不要创建记录或发送邮件。把变更放受控Action或Handler，读取组件才能安全重复执行。

## 故障实验与验收

在独立NOTES_DATA_NAME文件创建一份合法笔记，停止服务后将该文件改成坏JSON，再启动访问。应看到不可用而不是零条；恢复备份后reset可重读。不要在用户真实文件上做破坏实验。

验收记录错误出现层、用户提示、有限诊断、修复与重试结果。还需证明表单非法输入仍在表单旁反馈，未登录走登录导航，缺失资源走not-found。能把这三类正常控制与异常分清，才算正确使用error边界。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/file-conventions/error) · [阶段](./index.md) · [路线](../index.md)。

[上一课：loading：等待界面与路由边界](./07-loading等待.md) · [下一课：not-found：资源缺失与信息边界](./09-not-found缺失.md)
