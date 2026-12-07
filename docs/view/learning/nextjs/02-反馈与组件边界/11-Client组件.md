---
title: "Client组件：交互入口与初始预渲染"
description: "理解use client的模块边界、状态与Effect，避免把Client误认为仅浏览器渲染。"
track: nextjs
stage: 02-反馈与组件边界
order: 11
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/api-reference/directives/use-client
---

# Client组件：交互入口与初始预渲染

<MechanismDiagram id="nextjs-rsc-hydration" title="Next 的服务器组件与客户端水合" />

**读图：** 服务器执行 Server 组件并组织 RSC 输出，首次访问再生成初始 HTML。浏览器显示 HTML，加载 Client 组件代码后水合交互；Server 组件的数据访问源码不因此在浏览器重跑。后续软导航可获取新的 RSC 输出并复用共享布局。跨边界的 props 和渲染内容仍对用户可见，不能因为来源是服务器就发送秘密。

一个按钮需要点击加一，使用useState就要求Client边界。但use client不意味着首屏完全没有服务器HTML。前置是Server组件和React状态。本课解释模块边界、初始预渲染和Effect，让交互代码既能水合，也不误读服务器能力。

## use client标记模块入口

文件顶部的use client告诉编译系统，这个模块及其运行时依赖属于客户端交互边界。并非每个子组件都要重复声明，也不是只标函数内某几行。把私有服务器模块导入其中，会扩大或破坏依赖边界，所以交互入口应尽量小。

Client组件可使用状态、事件和Effect。首次页面加载时，它通常仍可参与服务器预渲染HTML，之后由浏览器加载代码并水合。因而在组件渲染体直接访问window，仍可能在服务器阶段报错；需要浏览器能力时放Effect或用户事件。

## 可运行计数器

项目app/components/Counter.tsx对应以下完整组件，/lab渲染它。启动dev访问/lab并点击：

```tsx
'use client';
import { useState } from 'react';
export function Counter({ initial = 0 }: { initial?: number }) {
  const [value, setValue] = useState(initial);
  return <button onClick={() => setValue(current => current + 1)}>
    客户端计数：{value}
  </button>;
}
```

预期初始为零，点击递增，不需要请求文件仓库。查看源HTML可看到初始文字，交互依赖浏览器JavaScript。关闭JS后按钮可能仍显示，但不会执行React点击逻辑，说明“看得到”与“可交互”是两步。

## Effect与浏览器状态

读取localStorage应在合适的Effect或事件中进行，并设计初始稳定UI。服务器不知道用户浏览器存储，不能在首轮渲染随意分支成不同HTML。先渲染一致占位，再同步浏览器状态，比用typeof window在渲染中产生两套结构更可靠。

Effect需要清理监听、定时器与请求生命周期。开发Strict Mode可能暴露重复初始化，不能通过关闭检查隐藏泄漏。页面离开后仍写状态、同一监听重复注册，都是Client环境真实问题，与Next是否服务端渲染无关。

## props不是后门

Server父组件传给Client的数据会进入可观察协议，不能含密钥或完整内部对象。项目NoteForm得到笔记字段与revision用于编辑，这些本来已授权显示；owner和会话验证仍留在服务器。客户端隐藏的revision也可被改，Action必须重新解析并比较。

Server Action引用可以传入表单，但这是框架专用调用协议，不是任意函数闭包都序列化。对普通回调、类实例和特殊对象要检查支持范围，不能让TypeScript的结构相容替代运行时边界。

## 客户端包与性能

use client越靠近局部交互，通常越能保留Server组件的服务端读取与较小浏览器依赖。把根layout标为client可能让大量模块进入客户端图，增加下载与执行成本。实际收益要看bundle和用户路径，不凭文件行数推断。

也不要为了避免Client把每次输入都发服务器。即时输入、展开与计数适合本地状态，保存与权限判断交服务器。清楚划分短期UI状态与权威数据，比追求全部Server或全部Client更实用。

## 故障对照

删掉use client后使用useState会遇到框架边界错误；在渲染中读取window可能在预渲染失败；服务器与浏览器初始随机值不同可能水合不一致。每种故障指向不同机制，不应统一加dynamic或禁SSR掩盖。

如果第三方组件需要Client而未声明，可用小包装入口承接，但要确认它在预渲染阶段是否访问浏览器。关闭SSR是特定选择，不应成为不理解依赖行为的默认修补。

## 练习与验收

运行Counter并确认首屏文字与点击；增加Effect读取浏览器主题但保持初始HTML稳定。再将一个仅服务器模块误导入，观察边界错误后恢复。验收需要解释use client作用于模块图、Client为何仍可预渲染，以及状态、Effect和服务器权威数据分别负责什么。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/api-reference/directives/use-client) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Server组件：靠近数据的UI](./10-Server组件.md) · [下一课：组件边界：组合、序列化与server-only](./12-组件边界.md)
