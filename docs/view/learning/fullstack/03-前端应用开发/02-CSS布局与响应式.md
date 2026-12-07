---
title: "CSS布局与响应式"
description: "从盒模型、Flex 与 Grid 建立任务页面布局，处理长文本、窄屏与内容溢出。"
track: fullstack
stage: "03-前端应用开发"
order: 2
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design"
  - "https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout"
  - "https://developer.mozilla.org/en-US/docs/Web/CSS/box-sizing"
---

# CSS布局与响应式

<MechanismDiagram id="fullstack-css-box-sizing" title="CSS尺寸：声明宽度到最终布局" />

**读图：** content-box 的 width 指内容宽度，内边距和边框还需另加；border-box 把这些部分纳入声明宽度。外边距仍在边框外，并不会被 border-box 吃掉。进入 Flex 或 Grid 后还要考虑布局算法、可用空间和内容最小尺寸，长文本可能把子项撑开。先明确盒子边界，再观察 min-width:0、换行与滚动，避免用全局隐藏溢出遮住信息。

## 目标与前置

CSS 描述结构如何呈现。响应式布局让同一页面适应不同空间和输入环境，而不是为每个手机型号写一套页面。先能写 HTML，本篇再搭建 WorkspaceHub 的导航与任务区，解释盒模型、布局轴和内容约束。

## 先理解盒子怎样占空间

元素盒子包含内容、内边距、边框和外边距。默认 content-box 的 width 只限制内容，border-box 则把内边距与边框计入宽度，通常更容易组织页面。普通文档流、Flex 与 Grid 是不同布局机制；Flex 擅长沿一条轴排列，Grid 擅长同时定义行列。

Flex 子项默认的最小尺寸可能受内容影响，长链接会把容器撑开。min-width: 0 允许子项在布局约束内缩小，overflow-wrap 控制长文本换行。不能只加 overflow:hidden 掩盖问题，否则用户可能看不到重要内容。固定高度也应谨慎，文字放大后必须仍能访问全部信息。

## 建立宽窄都可用的布局

保存为 layout.html 后打开，拖动窗口并使用浏览器设备模式观察。

~~~html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>任务布局</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, sans-serif; }
  .app { display: grid; grid-template-columns: 14rem minmax(0, 1fr); }
  nav, main { padding: 1rem; }
  nav { background: #eef2ff; }
  .tasks { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr)); gap: 1rem; }
  article { border: 1px solid #94a3b8; padding: 1rem; overflow-wrap: anywhere; }
  @media (max-width: 42rem) { .app { grid-template-columns: 1fr; } }
</style>
<div class="app">
  <nav aria-label="主导航"><a href="#tasks">任务</a></nav>
  <main id="tasks"><h1>WorkspaceHub</h1>
    <div class="tasks"><article>阅读接口设计</article><article>验证窄屏布局</article></div>
  </main>
</div>
~~~

宽屏时有固定导航列和可伸缩内容列，窄屏时改为上下排列；卡片依据可用空间自动换列。minmax(0, 1fr) 避免内容列的隐式最小尺寸撑开页面。卡片最小宽使用 min(100%, 16rem)，使极窄容器也不会强迫维持 16rem。断点根据内容何时拥挤选择，不代表某款设备型号。

## 布局选择也影响维护

页面布局和组件内部布局应分开：页面决定导航与主区，卡片决定内部标题和操作。避免通过全局选择器修改所有按钮或所有组件库内部类，局部样式更容易控制影响范围。Vue 中可使用 scoped 样式，但它不是彻底隔离一切继承和全局规则的魔法。

图片、表格和代码块都有自己的溢出特征。图片常用 max-width:100%，数据表可以放进明确的横向滚动容器，代码不应撑宽整页。移动端还应测试虚拟键盘、触摸目标和视口高度变化，单纯缩小桌面截图不够。

## 练习与验收

层叠规则决定最终哪个样式生效，不是写在文件后面就一定胜出；来源、重要性和选择器优先级都会参与。排查时用开发者工具检查计算样式与被覆盖声明，先找到真正来源，再调整规则。连续增加 !important 虽然能暂时压过冲突，却会让后续局部修改更难。

间距也应表达内容关系：卡片之间用 gap，组件内部使用一致的间距尺度。固定定位会让元素脱离普通流，需要为内容预留空间，避免窄屏下操作栏盖住最后一项任务。

给卡片填入很长的英文标识符、中文段落和多个操作按钮。在 320 像素宽与文字放大 200% 时检查内容可见、页面无意外横向溢出。验收时解释为何先限制内容列最小宽，而不是给整页隐藏横向滚动。

## 官方参考

[响应式设计](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/CSS_layout/Responsive_Design) 介绍适应策略；[Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout) 和 [盒模型](https://developer.mozilla.org/en-US/docs/Web/CSS/box-sizing) 定义布局规则。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
