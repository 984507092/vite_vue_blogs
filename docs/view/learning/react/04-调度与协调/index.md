---
title: "React 调度与协调"
description: "按原始自然编号阅读 10 篇 React 源码资料，主要对应 React 18 内部实现。"
stage: "04-调度与协调"
source: "D:/个人资料-lsa/React 源码"
sourceType: "curated-route"
checkDate: "2026-12-04"
---

# React 调度与协调

这些是用户提供的 React 源码资料，正文、原图链接与原有作者署名按来源保留。主要阅读 React 18 内部实现，内部接口不属于公共 API；React 19 的使用请查 [React 学习文档](https://react.dev/learn/)和[API 参考](https://react.dev/reference/react)。原写作日期未记录。

- [7. React 任务队列-最小堆](./07-React-任务队列-最小堆.md)
- [8. schedule调度——任务生成](./08-schedule调度-任务生成.md)
- [9. schedule调度——任务入队与调度](./09-schedule调度-任务入队与调度.md)
- [10. Schedule调度——任务执行启动机制](./10-Schedule调度-任务执行启动机制.md)
- [11. schedule调度——flushWork执行入口](./11-schedule调度-flushWork执行入口.md)
- [12. schedule调度——workLoop任务循环](./12-schedule调度-workLoop任务循环.md)
- [13. 虚拟DOM](./13-虚拟DOM.md)
- [14. fiber——探寻阶段（beginwork）](./14-fiber-探寻阶段beginwork.md)
- [15. fiber——回溯阶段（completeWork）](./15-fiber-回溯阶段completeWork.md)
- [16. Reconciler 与 Scheduler 的协作——时间切片与可中断渲染](./16-Reconciler-与-Scheduler-的协作-时间切片与可中断渲染.md)

## 阶段验收

选一个真实组件，记录更新从触发到提交的路径，并标明源码版本。能区分“组件需要遵守的规则”与“当前版本如何实现规则”，再进入下一阶段。

[返回 React 学习路线](../index.md) · [从零基础课程开始](../01-入门与组件/index.md) · [先做知识清单项目](../02-项目实战/index.md)
