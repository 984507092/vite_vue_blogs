---
title: "CSS：全局外壳与局部模块"
description: "用可访问的响应式表单与卡片组织样式，区分CSS作用域与组件执行环境。"
track: nextjs
stage: 05-界面与工程
order: 27
date: 2026-12-04
sources:
  - https://nextjs.org/docs/app/getting-started/css
---

# CSS：全局外壳与局部模块

全局CSS很方便，却可能让一个表单样式影响全站；CSS Modules隔离类名，也不隔离JavaScript执行。前置是HTML语义与React。本课用项目工作台解释样式作用域、响应式与可访问状态，避免把“美化”变成隐藏错误和损害操作。

## 全局外壳与局部组件

app/globals.css由根布局导入，适合颜色、字体、基础布局与公共按钮。局部模块使用Component.module.css，构建生成相应类名，减少命名冲突。模块化解决CSS选择器组织，不会让组件自动Server或Client，也不提供数据权限。

项目规模较小，明确使用一份全局样式加可读类名，没有额外CSS框架依赖。未来组件增长可以迁移局部模块，不必为了“工程化”一次引入所有工具。选择与维护成本、设计一致性和团队约定有关。

## 一个完整模块例子

创建app/components/InfoCard.module.css与组件：

```css
.card { border: 1px solid #dce4d9; border-radius: 12px; padding: 24px; background: white; }
.title { margin: 0 0 12px; font-size: 20px; }
```

```tsx
import styles from './InfoCard.module.css';
export function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <article className={styles.card}><h2 className={styles.title}>{title}</h2>{children}</article>;
}
```

在Server页面导入也可显示，CSS并不要求use client。输入字段与按钮交互状态才由组件能力决定。不要把样式文件和运行环境边界混为一谈。

## 项目的响应式布局

桌面笔记卡片三列，中等宽度两列，小屏一列。minmax(0,1fr)、输入min-width:0和长文本overflow-wrap避免单个超长标题撑破页面。正文保留换行，但不把用户文字当HTML。

响应式不是只缩小字体。工具栏要能换行，按钮有足够触达面积，表单标签在窄屏仍对应输入，错误信息不被固定高度裁掉。手机视口用svh等时也要考虑浏览器支持，实际浏览器验证比只看CSS断言更重要。

## 焦点与键盘

链接、按钮和输入有focus-visible轮廓，页面提供跳过导航链接。不能为了设计干净去掉所有outline；用户使用Tab时需要知道当前位置。自定义div点击通常不如原生button和Link，语义与键盘行为更可靠。

删除是破坏性操作，项目显示确认并可取消。disabled与pending应有文字说明，不只降低透明度。颜色传达状态时还要有文本，避免只用红绿区分成功失败。

## 表单与错误的视觉关系

useActionState返回错误显示在表单附近并使用role=alert。保留输入让用户修正，不因服务器400就清空全部草稿。成功导航与失败提示各有状态，不能用同一个绿色toast概括所有结果。

骨架只表达等待，空列表提供开始入口，异常页明确未完成。状态设计属于可用性，不是最后加一层皮肤。服务端权限失败也应保持相同语义，而不是为了“好看”把错误藏在控制台。

## 性能与动效

CSS选择器、图片和阴影也可能影响渲染，但先量测真实界面。项目不依赖复杂动画，减少不必要布局变化。若增加动效，尊重prefers-reduced-motion，避免高频布局属性动画与无限装饰运动。

样式体积与客户端JavaScript是不同成本。CSS Modules类名隔离不保证样式自动最小，根全局文件仍可能影响全部路由。构建产物和实际加载需要检查，不能只凭代码短就声称优化。

## 练习与验收

用键盘完成登录、搜索和编辑，检查焦点顺序。输入超长标题与连续无空格文本，在窄屏观察是否横向溢出。把InfoCard改成局部模块，确认其他h2不受影响。验收同时记录外观、语义、错误与响应式，不把截图整齐当全部功能完成。

官方资料核验日 2026-12-04。[官方参考](https://nextjs.org/docs/app/getting-started/css) · [阶段](./index.md) · [路线](../index.md)。

[上一课：Assets：public、图片与字体](./26-assets资源.md) · [下一课：Turbopack：真实dev与Webpack区别](./28-Turbopack.md)
