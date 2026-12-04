---
title: "JSX 与条件渲染"
description: "用 JavaScript 表达式描述界面，掌握 JSX、条件分支和数组渲染。"
stage: "01-入门与组件"
source: "https://react.dev/learn/"
sourceType: "authored-course"
checkDate: "2026-12-04"
---

# JSX 与条件渲染

## 学习目标与前置

前置是[创建项目](./01-环境与第一个页面.md)。这一课要能把一组普通数据变成界面，能根据数据决定是否显示某块内容。

## 核心概念

JSX 是 JavaScript 的语法扩展。标签里用 `{}` 放表达式，属性用 `className`，多个兄弟元素需要一个共同父节点或 Fragment。JSX 中插入字符串会按文本处理，不要为了显示普通文字注入 HTML。

表达式能得到一个值，例如 `done ? '已完成' : '待学习'`；`if`、`for` 这类语句应放在组件返回值之前，或者提取为函数。数组渲染使用 `map`；每个同级项的 `key` 应来自稳定的数据 ID。

## 可运行示例

替换 `src/App.tsx`：

```tsx
const lessons = [
  { id: 'jsx', title: 'JSX', done: true },
  { id: 'props', title: '组件与 Props', done: false },
]

export default function App() {
  const completed = lessons.filter(lesson => lesson.done).length

  return (
    <main className="learning-page">
      <h1>学习计划</h1>
      <p>已完成 {completed} / {lessons.length}</p>
      {lessons.length === 0 ? (
        <p>还没有课程。</p>
      ) : (
        <ul>
          {lessons.map(lesson => (
            <li key={lesson.id}>
              {lesson.title}：{lesson.done ? '已完成' : '待学习'}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
```

把 `lessons` 改为空数组时，如果保留 TypeScript 类型推断，可以直接删掉数组中的两条数据；此时后续访问属性会因空数组推断需要补类型。更明确的写法是先声明 `type Lesson = { id: string; title: string; done: boolean }`，再写 `const lessons: Lesson[] = []`。

## 常见坑

- `0 && <p>内容</p>` 会渲染 `0`。需要判断时写 `count > 0 && ...`。
- `map` 回调使用 `{}` 时需要显式 `return`；使用 `(...)` 可以直接返回 JSX。
- 把数组下标当 `key`：插入、排序或删除后，下标无法代表同一个数据项。
- JSX 不是字符串模板，直接写 `${title}` 不会得到预期插值。

## 练习与验收

添加三条有唯一 ID 的课程，完成数量随数据变化；再测试空数组。能解释 `filter` 的结果为什么无需额外保存，就进入组件拆分。更多语法可查 [Writing Markup with JSX](https://react.dev/learn/writing-markup-with-jsx)。

[上一课](./01-环境与第一个页面.md) · [下一课：组件与 Props](./03-组件与Props.md) · [总路线](../index.md)
