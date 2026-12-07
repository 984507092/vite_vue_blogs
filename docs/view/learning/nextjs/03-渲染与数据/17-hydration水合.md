---
title: "Hydration：让初始界面具备交互"
description: "追踪服务器HTML与客户端状态接管，定位时间、随机值和浏览器API不一致。"
track: nextjs
stage: 03-渲染与数据
order: 17
date: 2026-12-04
sources:
  - https://react.dev/reference/react-dom/client/hydrateRoot
---

<MechanismDiagram id="nextjs-rsc-hydration" title="Next 的服务器组件与客户端水合" />

**读图：** 服务器执行 Server 组件并组织 RSC 输出，首次访问再生成初始 HTML。浏览器显示 HTML，加载 Client 组件代码后水合交互；Server 组件的数据访问源码不因此在浏览器重跑。后续软导航可获取新的 RSC 输出并复用共享布局。跨边界的 props 和渲染内容仍对用户可见，不能因为来源是服务器就发送秘密。

# Hydration：让初始界面具备交互

服务器已经给浏览器完整按钮文字，为什么还需要JavaScript？前置是Client组件与初始HTML。Hydration把React交互逻辑连接到已有服务器标记，本课解释一致性要求、常见不匹配与正确浏览器状态读取，避免用忽略警告掩盖结构错误。

## 初始HTML与交互接管

服务器预渲染让用户较早看到内容，浏览器随后加载Client组件代码，React在已有结构上建立对应关系和事件处理。这个过程要求服务器结果与客户端首次渲染兼容；它不是把页面一律删除重画，也不是Server组件源码在浏览器再跑一遍。

Counter初始文字来自预渲染，点击递增来自客户端状态。关闭JavaScript时可能仍看到零，却不会响应React事件。Server组件本身没有同样的客户端交互执行入口，水合主要针对相应Client树。

## 可运行一致初值实验

项目Counter从initial prop建立状态，先在Server父级传固定值三，访问/lab：

```tsx
'use client';
import { useState } from 'react';
export function StableCounter({ initial }: { initial: number }) {
  const [count, setCount] = useState(initial);
  return <button onClick={() => setCount(value => value + 1)}>计数：{count}</button>;
}
```

服务器与浏览器首次都显示三，点击变四。不要在首轮直接Math.random或Date.now生成不同文字，除非通过明确的服务器值传递或专门延迟显示策略。客户端状态初始化函数也可能在预渲染中执行，不能假设只跑浏览器。

## 常见不匹配来源

时间时区、随机数、浏览器存储、非法HTML嵌套和扩展修改DOM都可能造成差异。服务器不知道window宽度或localStorage，渲染中用typeof window分支出两种结构，也可能不一致。先让首屏一致，再用Effect同步浏览器信息。

非法HTML会被浏览器自动修复，React看到的真实树与服务器预期不同；例如错误嵌套段落并不是加use client能解决。检查DOM结构比只搜索某个警告关键词更重要。

## 什么时候用Effect

读取用户本机主题或媒体查询，可以在Effect中更新状态，同时提供稳定初始展示。Effect不是服务器执行，也不适合每次无条件发重复写请求。注册监听和计时器要返回清理，开发Strict Mode帮助发现不对称生命周期。

如果用户必须在水合前完成表单基础提交，Server Action与原生表单可提供渐进增强路径；但复杂Client交互和pending体验仍受代码加载影响。不要把服务器渲染当离线应用保证。

## suppressHydrationWarning不是修复

该属性只适合少数不可避免的局部差异提示，不会让错误状态、事件归属或任意子树自动正确。无差别添加可能掩盖真正结构不一致。关闭SSR也只是特定组件选择，会失去相应首屏能力，不应作为默认逃生口。

调试先重现纯净浏览器与当前运行模式，再比较服务器输出与客户端首轮数据。若只有某环境出现，记录时区、语言与扩展，而不是把问题归为“Next偶尔出错”。

## 性能与正确性分开

水合需要下载和执行客户端代码，过大的Client边界会增加成本。Server组件可减少浏览器需要执行的数据访问与展示逻辑，但不能简单断言所有页面自动更快。用真实用户设备观察可交互时间、长任务与包体积。

点击前文字可见与事件可响应是不同指标。Streaming先到外壳也不保证交互已经全部完成。评估时按用户任务记录，而不只截图首屏或测一个接口耗时。

## 练习与验收

先让初值固定并验证点击，再故意用随机值触发不一致，记录原因后恢复。增加Effect读取浏览器偏好，确认初始结构保持一致、监听可清理。验收能解释HTML、Client代码和水合三步，指出Server组件不需要同样浏览器执行，并拒绝用全局忽略警告冒充修复。

官方资料核验日 2026-12-04。[官方参考](https://react.dev/reference/react-dom/client/hydrateRoot) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Streaming：Suspense分段到达](./16-streaming流式.md) · [下一课：数据获取：直接仓库与fetch](./18-数据获取.md)
