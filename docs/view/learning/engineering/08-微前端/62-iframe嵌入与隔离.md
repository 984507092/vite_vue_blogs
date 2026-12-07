---
title: iframe嵌入与隔离：文档、来源和Sandbox
description: 在不同端口实际嵌入子页面，区分同源策略、sandbox、CORS和页面销毁资源。
track: engineering
stage: 08-微前端
order: 62
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe
  - https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy
---

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

# iframe嵌入与隔离：文档、来源和Sandbox

## 目标与前置

前置是浏览器来源、DOM和HTTP。目标是实际嵌入另一个文档，说明父子能直接读什么、需要消息做什么。iframe有自己的文档和浏览上下文，父页面DOM中只有框架元素，不代表子文档节点成为普通后代。来源由协议、主机和端口共同确定，所以127.0.0.1:3570与3571是不同源，即使在同一台机器。

跨源同源策略限制直接读取子页面DOM等能力，postMessage提供受控通信。CORS主要控制某些跨源请求读取，不是允许iframe直接访问父DOM的开关；嵌入还可能受CSP frame-ancestors或X-Frame-Options限制。不要把所有跨源失败都通过加星号CORS解决。

## 真实工作台的嵌入

下载[工作台](/learning/engineering-workspace.zip)，构建启动后宿主3570加载3571/iframe.html。宿主显式设置title供可访问性识别，并设置sandbox能力。当前子页面来源与父不同，允许scripts与same-origin是为了在子自己的来源中运行和发送有明确origin的消息。

```js
const frame = document.createElement('iframe')
frame.title = '跨源教学子页面'
frame.src = 'http://127.0.0.1:3571/iframe.html'
frame.sandbox = 'allow-scripts allow-same-origin'
document.querySelector('#frame-root').append(frame)
```

不要将这组sandbox权限机械用在同源不可信页面。允许脚本且保留同源身份的同源内容可能削弱隔离，子内容可获得更强访问机会；安全设计要结合实际来源、权限与导航。opaque origin的sandbox会改变消息origin语义，本实验没有声称覆盖所有sandbox配置。

## 完整运行与失败观察

根`pnpm start`后打开宿主，点击加载iframe应显示ready；移除后框架DOM消失。也可以把下面完整脚本放一个已含frame-root的宿主页面模块中，实际验证创建与清理。

```js
const origin = 'http://127.0.0.1:3571'
const frame = document.createElement('iframe')
frame.title = '教学嵌入'
frame.src = origin + '/iframe.html'
frame.sandbox = 'allow-scripts allow-same-origin'
const receive = event => {
  if (event.origin !== origin || event.source !== frame.contentWindow) return
  console.log('trusted frame notification', event.data)
}
window.addEventListener('message', receive)
document.querySelector('#frame-root').append(frame)
const remove = () => {
  window.removeEventListener('message', receive)
  frame.remove()
}
document.querySelector('#remove-frame').addEventListener('click', remove, { once: true })
```

预期消息来源正确，移除时父监听一起清理。这段仅展示来源与生命周期，正式工作台还验证payload结构；不能把console打印直接升级为执行命令。iframe load事件只说明文档加载阶段，不保证内部业务已经就绪，因此使用ready消息确认应用状态。

## 隔离解决什么、不解决什么

父页面还应限制可信嵌入地址，不能让外部输入任意替换src后仍发送敏感消息。框架窗口被导航到别处时，contentWindow引用可能还在而来源已变，精确targetOrigin能避免误投；接收端也每次重新校验来源，不把一次ready当永久授权。

独立文档减少样式直接互相影响，也有自己的全局对象，但仍可能消耗CPU、内存、网络和用户注意力。嵌入并不自动限制所有资源，更不赋予内容可信身份。凭据、第三方Cookie、存储策略与浏览器版本也影响登录体验，不能用本机匿名页面成功推导企业登录全兼容。

尺寸、焦点、键盘和导航需要明确设计。子页面高度变化可通过受控消息通知，父页面限制范围，不接受任意值覆盖全屏。弹窗、下载、顶级导航等sandbox权限按必要性单独开放，不能为了方便全部放开。可访问名称与聚焦顺序同样属于用户验收。

## 练习与验收

尝试父页面直接读取跨源frame文档，观察浏览器拒绝后改用消息，不去关闭浏览器安全策略。再把URL指错，确认父应用给出等待或失败状态；真实产品需要超时与重试政策，当前练习不冒充完整容错。验收包含不同端口来源、ready、移除清理与权限说明，能区分嵌入、CORS和同源策略三层。

[上一课](./61-微前端是什么.md) · [下一课](./63-postMessage通信.md) · [阶段目录](./index.md)
