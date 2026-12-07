---
title: qiankun原理：HTML入口、生命周期和宿主协调
description: 从真实装载链解释入口获取、脚本执行、生命周期导出与沙箱，不把动态import或iframe叫作完整qiankun。
track: engineering
stage: 08-微前端
order: 64
date: 2026-12-04
sources:
  - https://qiankun.umijs.org/guide
  - https://qiankun.umijs.org/api
  - https://github.com/umijs/qiankun
---

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

# qiankun原理：HTML入口、生命周期和宿主协调

## 目标与前置

前置是模块产物、DOM和应用生命周期。目标是沿一次真实子应用装载解释发生了什么，不把框架名字当黑盒。工作台固定qiankun2.10.16，使用loadMicroApp手动挂载，而不是只有一个模拟mount函数。它基于相关装载与生命周期机制组织子应用，帮助处理HTML入口、脚本执行和应用容器，但不是浏览器级不可信代码隔离设施。

发布者给一个HTML入口，宿主取得HTML及其脚本、样式等资源，装载器按受控方式执行脚本，取得bootstrap、mount、unmount等导出。应用管理层再按生命周期调用，挂入指定容器。这里有真实网络、资源路径、代码执行和状态机，和import一个本地JSON或插入iframe不是同一机制。

## 为什么需要生命周期契约

bootstrap通常准备一次性能力，mount建立本次DOM、订阅和计时器，unmount释放这些拥有资源，update处理明确的新props。每个函数返回Promise使宿主知道何时完成；脱链异步工作不在这个完成关系里。子应用返回mount成功但内部请求还会任意改旧DOM，仍然存在资源与竞态问题。

完整卸载不仅移除可见节点，还包括全局事件、Interval、观察器和外部订阅。框架可能协助处理部分常见副作用，但应用自己仍应实现明确清理。不能看到页面空了就宣称子应用完全停止，也不能把reload作为每次卸载的默认补丁。

## 实际装载入口

下载[工作台](/learning/engineering-workspace.zip)，host构建使用Vite，child用Webpack输出UMD生命周期。宿主关键调用如下，完整main.js有加载状态、异常提示和按钮。

```js
import { loadMicroApp } from 'qiankun'
const micro = loadMicroApp({
  name: 'engineering-child',
  entry: 'http://127.0.0.1:3571/child/',
  container: '#micro-root',
  props: { title: '来自宿主', onStatus: text => console.log(text) },
}, { sandbox: { experimentalStyleIsolation: true } })
await micro.mountPromise
await micro.update({ title: '更新标题' })
await micro.unmount()
```

这是浏览器模块代码，应在已包含micro-root且构建完成的宿主环境执行。不要在Node终端直接运行并误判document缺失。entry固定可信本机来源，不允许用户任意填写脚本URL；回调传递的是受控能力，不交给子应用整个宿主内部store。

## 资源路径与导出

子HTML引用/child/child.js，服务器提供精确CORS允许3570。CORS在这里用于宿主获取子资源，不等于安全沙箱。UMD导出使装载器能取得生命周期，独立模式则通过__POWERED_BY_QIANKUN__判断是否自行挂载。若导出缺失、资源404或挂载容器不对，HTML入口200也仍会失败。

Webpack产物当前只有一个脚本，避免把演示变成复杂公共路径谜题；真实应用有动态资源时要配置运行时public path与部署base，并测试懒加载。Vite与Webpack输出格式不同，不能把任意ESM入口直接当作所有qiankun版本都能处理的UMD生命周期。

## 沙箱与失败边界

同文档运行的子代码仍能使用许多宿主能力。代理全局对象和样式范围主要减少意外污染，不是运行恶意代码的安全隔离。发布来源、依赖与权限必须先可信；敏感操作在服务端授权，不能靠子应用被叫作sandbox就接受任意模型输出脚本。

练习沿网络面板记录HTML、脚本与样式，按先后标出生命周期，故意修改入口路径观察宿主失败提示后恢复。验收必须包含真实loadMicroApp装载、导出、容器与卸载，不只运行一个手工生命周期函数。理解装载链才能把构建错误、网络错误与应用错误分开排查。

[上一课](./63-postMessage通信.md) · [下一课](./65-qiankun主子接入.md) · [阶段目录](./index.md)
