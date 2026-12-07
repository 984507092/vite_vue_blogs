---
title: JS沙箱与CSS隔离：减少污染不等于安全执行
description: 区分代理全局、样式重写、Shadow DOM和浏览器来源边界，验证当前qiankun配置的有限作用。
track: engineering
stage: 08-微前端
order: 66
date: 2026-12-04
sources:
  - https://qiankun.umijs.org/api
  - https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM
---

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

# JS沙箱与CSS隔离：减少污染不等于安全执行

## 目标与前置

前置是qiankun与iframe。目标是准确理解sandbox配置针对哪些冲突，不给恶意脚本虚假安全承诺。同一文档微应用可能修改window、注册全局监听、插入样式和操作DOM；框架提供代理、恢复与作用域机制，主要减少应用之间的意外污染。它不等同于操作系统权限隔离，也不等同跨源iframe的浏览器限制。

qiankun某些模式通过Proxy等机制管理全局读写，旧环境或不同配置可能采用不同策略。代理对象不代表所有引用都经过它：闭包、共享原型、外部模块、DOM和网络能力仍要分析。不能把模型生成代码放进微应用后说“有sandbox所以可以执行”，来源和权限必须先受信任。

## CSS的几种边界

普通全局CSS可能影响宿主h1、button等节点。选择器重写把规则限定到微应用容器，Shadow DOM提供不同样式封装，但二者不是同一种行为。弹层挂到document.body、第三方库动态插样式、继承变量和字体仍可能需要协调。隔离也可能破坏原组件的主题或portal策略，必须真实验证。

工作台loadMicroApp启用experimentalStyleIsolation，子HTML的样式只针对child-root内容。当前没有声称启用strictStyleIsolation或覆盖所有CSS特性。选项名里的experimental说明其边界应按当前官方实现核对，不可把一个配置值推广为永久通用标准。

```js
const micro = loadMicroApp({
  name: 'engineering-child', entry: 'http://127.0.0.1:3571/child/',
  container: '#micro-root', props: { title: '样式对照' },
}, { sandbox: { experimentalStyleIsolation: true } })
await micro.mountPromise
```

这段是宿主已有机制，不要在原按钮之外再运行一次同名实例。测试样式应观察宿主与子应用各自节点，而不是仅看子标题变色。若宿主按钮也被规则影响，查注入位置、选择器与portal，再考虑是否需要改组件结构或更强文档隔离。

## 完整可运行对照

下载[工作台](/learning/engineering-workspace.zip)，构建启动后挂载子应用。下面在宿主控制台观察真实样式，再卸载；它只读取当前页面，不执行外部代码。

```js
const hostButton = document.querySelector('#mount-child')
const childHeading = document.querySelector('#micro-root h3')
if (!childHeading) throw new Error('mount child first')
console.log({
  hostColor: getComputedStyle(hostButton).color,
  childColor: getComputedStyle(childHeading).color,
  childInsideContainer: document.querySelector('#micro-root').contains(childHeading),
})
```

预期子标题在微容器内并应用自己的绿色规则，宿主样式保持其设计。浏览器实际值以当前样式为准，不用一个固定rgb数字当跨主题标准。此观察不能证明所有动态CSS、弹层、浏览器版本或恶意DOM操作被隔离，需要按实际库补测试。

## 资源清理不自动等于恢复

子应用自己创建Interval和hash监听，在unmount显式移除。即使框架协助跟踪部分全局副作用，也不应省掉拥有者清理；否则换加载方式或独立运行时就泄漏。DOM移除不停止定时器，Promise超时不打断同步循环，共享存储和Cookie也不因为样式隔离而独立。

跨应用共享一个库实例可能携带全局状态，隔离配置未必能重置它。第三方SDK读写localStorage或注册service worker还有独立范围。需要强隔离的非可信内容应考虑浏览器来源、iframe权限或更专门环境，而不是不断给同文档框架增加白名单。

## 练习与验收

在隔离副本给子样式增加一个宽泛button选择器，观察当前重写是否限制它，再恢复。为一个portal组件列出挂载容器和主题变量政策，不需要本轮引入组件库。验收说明启用的具体选项、真实节点与样式结果、资源清理和未覆盖范围，明确沙箱、样式封装与权限三项不能互相冒充。

[上一课](./65-qiankun主子接入.md) · [下一课](./67-路由通信与卸载.md) · [阶段目录](./index.md)
