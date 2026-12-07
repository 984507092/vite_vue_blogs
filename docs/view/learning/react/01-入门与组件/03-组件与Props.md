---
title: "组件与 Props"
description: "把重复界面提取为组件，以 TypeScript Props 声明组件输入。"
stage: "01-入门与组件"
source: "https://react.dev/learn/passing-props-to-a-component"
sourceType: "authored-course"
checkDate: "2026-12-04"
---

# 组件与 Props

<MechanismDiagram id="react-keyed-state-identity" title="React身份：状态归属于树中的位置与key" />

**读图：** 左列先比较同一父级中的元素类型与 key；可匹配时 React 尝试复用已有组件身份，仍需重新计算本轮输出。右列展示不能匹配时的卸载与挂载，旧 Hook 状态和外部订阅应随旧身份清理。列表索引作为 key 在重排时可能把另一项数据交给原来的实例，导致输入草稿或局部状态串项。key 不会作为普通 prop 自动传给组件，也不是跨父级移动的通用保留凭证。

## 学习目标与前置

前置是能读懂 JSX、对象与数组。这一课把学习卡片提取为可复用组件，理解数据从父组件流向子组件。

## 核心概念

组件是返回 JSX 的函数；Props 是调用组件时传入的数据。父组件决定数据，子组件按输入显示。不要在子组件里修改 Props，也不要每次渲染都在父组件函数内部声明新的组件类型。

组件是否值得拆分，先看它有没有独立语义、重复结构或清楚的输入输出，不必把每个标签都做成组件。

## 可运行示例

下面的代码可以完整替换 `src/App.tsx`。先把组件放在同一文件理解关系，后续再按职责分文件。

```tsx
type LessonCardProps = {
  title: string
  minutes: number
  completed?: boolean
}

function LessonCard({ title, minutes, completed = false }: LessonCardProps) {
  return (
    <article>
      <h2>{title}</h2>
      <p>预计 {minutes} 分钟</p>
      <p>{completed ? '已完成' : '待学习'}</p>
    </article>
  )
}

export default function App() {
  return (
    <main>
      <h1>今天的学习</h1>
      <LessonCard title="组件与 Props" minutes={20} completed />
      <LessonCard title="事件与状态" minutes={30} />
    </main>
  )
}
```

`completed?` 表示可省略，默认值在函数解构时提供。数字和布尔值使用 `{}`，字符串可用引号。如果把 `minutes` 传为 `"20"`，TypeScript 会提示与 `number` 不一致。

拆文件时，将 `LessonCard` 和类型移动到 `src/LessonCard.tsx`，用 `export default function LessonCard...` 导出，再在 `App.tsx` 写 `import LessonCard from './LessonCard'`。同一组件只保留一份定义。

## 常见坑

- `<lessonCard />` 会被当作标签名，组件名称首字母需要大写。
- `completed="false"` 是字符串，不是布尔假值；应写 `completed={false}`。
- 传入对象后直接给它增加字段会修改上游数据；用事件通知父组件处理更新。
- 类型通过不代表所有输入都可靠，外部 JSON 仍需运行时校验。

## 练习与验收

增加 `topic: string` 并显示它，保证每次使用都传入主题。故意遗漏属性，读懂类型错误，再修正。两张卡片显示不同数据且互不影响，就完成这一课。

参考：[Passing Props](https://react.dev/learn/passing-props-to-a-component)。

[上一课](./02-JSX与条件渲染.md) · [下一课：事件与状态](./04-事件与状态.md) · [总路线](../index.md)
