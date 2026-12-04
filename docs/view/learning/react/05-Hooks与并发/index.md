---
title: "React Hooks与并发"
description: "按原始自然编号阅读 10 份 React 源码资料，整理为 11 个独立知识点，主要对应 React 18 内部实现。"
stage: "05-Hooks与并发"
source: "D:/个人资料-lsa/React 源码"
sourceType: "curated-route"
checkDate: "2026-12-04"
---

# React Hooks与并发

这些是用户提供的 React 源码资料，正文、原图链接与原有作者署名按来源保留。主要阅读 React 18 内部实现，内部接口不属于公共 API；React 19 的使用请查 [React 学习文档](https://react.dev/learn/)和[API 参考](https://react.dev/reference/react)。原写作日期未记录。

- [17. useEffect 源码解析](./17-useEffect-源码解析.md)
- [18. useState 源码解析](./18-useState-源码解析.md)
- [19-01. useMemo 源码解析](./19-01-useMemo源码解析.md)
- [19-02. useCallback 源码解析](./19-02-useCallback源码解析.md)
- [20. useRef 源码解析](./20-useRef-源码解析.md)
- [21. useInsertionEffect 源码详解](./21-useInsertionEffect-源码详解.md)
- [22. useImperativeHandle 源码详解](./22-useImperativeHandle-源码详解.md)
- [23. useTransition 源码详解](./23-useTransition-源码详解.md)
- [24. Suspense 源码详解](./24-Suspense-源码详解.md)
- [25. context 源码详解](./25-context-源码详解.md)
- [26. 为什么 hooks 不能写在 if 判断里面](./26-为什么-hooks-不能写在-if-判断里面.md)

## 阶段验收

选一个真实组件，记录更新从触发到提交的路径，并标明源码版本。能区分“组件需要遵守的规则”与“当前版本如何实现规则”，再进入下一阶段。

[返回 React 学习路线](../index.md) · [从零基础课程开始](../01-入门与组件/index.md) · [先做知识清单项目](../02-项目实战/index.md)
