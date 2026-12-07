---
title: "Effect 与外部系统"
description: "用 useEffect 同步页面标题与计时器，理解依赖、清理和 StrictMode。"
stage: "01-入门与组件"
source: "https://react.dev/learn/synchronizing-with-effects"
sourceType: "authored-course"
checkDate: "2026-12-04"
---

# Effect 与外部系统

<MechanismDiagram id="react-commit-effect-phases" title="React提交：DOM、ref与不同Effect" />

**读图：** 左列给出本系列 React18 模型的 before-mutation、mutation、layout 与后续 passive 处理。Mutation 对可见宿主树应用变化，并处理对应清理；layout 阶段运行布局类 setup 与相关 ref 挂接。右侧强调 insertion effect 在变更相关处理中工作，不能依赖整个DOM或ref已经就绪；passive effect 可在不同调度条件下于绘制前执行，不能把本文中“绘制后”的简化描述当作保证。浏览器是否获得绘制机会由宿主和工作负载共同决定。

## 学习目标与前置

前置是状态和组件渲染。目标是识别真正需要 Effect 的操作，并给订阅、计时器或请求提供适当清理。

## 核心概念

渲染根据输入计算 JSX。事件处理用户操作。Effect 用于把组件状态与外部系统同步，例如 DOM API、存储、订阅或网络连接。

“完成数量 = 数组中 `done` 为真的个数”直接在渲染中计算，不需要用 Effect 再保存一份数量。Effect 使用了组件中的响应值，就应声明相应依赖；清理函数负责撤销上一次同步。

## 可运行示例

替换 `src/App.tsx`：

```tsx
import { useEffect, useState } from 'react'

export default function App() {
  const [seconds, setSeconds] = useState(0)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    const previousTitle = document.title
    document.title = `已学习 ${seconds} 秒`
    return () => { document.title = previousTitle }
  }, [seconds])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setSeconds(previous => previous + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])

  return (
    <main>
      <h1>学习计时器</h1>
      <p>已学习 {seconds} 秒</p>
      <button onClick={() => setRunning(previous => !previous)}>
        {running ? '暂停' : '开始'}
      </button>
      <button onClick={() => { setRunning(false); setSeconds(0) }}>重置</button>
    </main>
  )
}
```

这是学习用的计数示例，后台标签页可能限制计时器，不适合当精密计时工具。要计算真实持续时间，应保存开始时间，并按时间差推导显示值。

开发环境的 StrictMode 可能额外执行 Effect 的设置与清理，帮助发现缺少清理的问题。保持它开启，修复不对称的外部操作；不要靠“只运行一次”的标记隐藏问题。

## 常见坑

- 每次渲染创建计时器却不清理，导致越来越快。
- Effect 中设置自己依赖的状态，产生循环更新。
- 把提交表单、下载文件放进 Effect，导致用户没有点击也触发。
- 异步请求可能晚到；请求类 Effect 需考虑取消或忽略过期结果。

## 练习与验收

开始、暂停、继续、重置各操作数次，每秒最多增加一次；暂停后数字保持不动。删掉清理观察问题，再恢复。能说明为什么筛选数组不需要 Effect，就开始完整项目。

参考：[Synchronizing with Effects](https://react.dev/learn/synchronizing-with-effects)、[useEffect](https://react.dev/reference/react/useEffect)。

[上一课](./05-表单与列表更新.md) · [下一阶段：个人知识清单](../02-项目实战/index.md) · [总路线](../index.md)
