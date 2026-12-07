---
title: postMessage通信：Origin、Source与版本协议
description: 使用实际跨端口iframe发送标题，验证消息来源、结构、范围和监听释放，不信任任意窗口数据。
track: engineering
stage: 08-微前端
order: 63
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
---

<MechanismDiagram id="engineering-microfrontend-lifecycle" title="微前端：同文档生命周期与跨源消息分开" />

**读图：** 左列沿qiankun可信入口装载、挂载更新到卸载清理，右列沿跨源iframe建立窗口、验证消息再移除。props函数只用于同文档受控接口，postMessage则使用可克隆数据并检查origin、source与结构。两条路线不代表相同安全边界：同文档沙箱主要减少污染，不能执行任意不可信代码。

# postMessage通信：Origin、Source与版本协议

## 消息首先是外部输入

前置是iframe和浏览器来源。目标是建立一个有限消息协议，说明为什么只看type不够。message事件可能来自多个窗口，payload可以是各种可克隆值；接收函数必须验证origin、source和数据结构。字符串写着“来自子应用”不构成身份，某个同源其他窗口也可能发送同样字段。

发送端设置精确targetOrigin，避免子窗口导航后把数据交给非预期来源。接收端再检查event.origin与期望来源一致，并且event.source等于当前iframe.contentWindow。两项都要做：origin确认来源范围，source确认具体窗口。之后才验证channel、version、type、text与容量，不能把一个检查当成全部安全。

## 工作台协议

@eng/contracts只接受四个字段，channel为engineering-lab，version为1，type属于ready、set-title、status，text最多二百代码单元。未知字段直接拒绝，避免未来随意扩成任意执行协议。@eng/domain的acceptFrameMessage先做来源，再调用真实解析器。

```js
export function acceptFrameMessage(event, expectedOrigin, expectedSource) {
  if (event.origin !== expectedOrigin || event.source !== expectedSource) {
    throw new Error('untrusted_message')
  }
  return parseFrameMessage(event.data)
}
```

函数不读取DOM、不执行payload脚本，返回干净协议对象。TypeScript声明只是辅助开发，运行解析器才参与边界。消息数据如果要影响后端请求，服务器仍要授权；浏览器来源验证不等于用户拥有某个业务资源。

## 完整通信示例

下载[工作台](/learning/engineering-workspace.zip)，启动宿主3570与子页面3571，加载iframe后发送标题，应收到status并更新子标题。宿主核心逻辑如下，完整页面已包含输入、状态和移除按钮。

```js
import { acceptFrameMessage } from '@eng/domain'
const childOrigin = 'http://127.0.0.1:3571'
const frame = document.querySelector('iframe')
const receive = event => {
  try {
    const message = acceptFrameMessage(event, childOrigin, frame.contentWindow)
    document.querySelector('#frame-status').textContent = `${message.type}: ${message.text}`
  } catch { }
}
window.addEventListener('message', receive)
frame.contentWindow.postMessage({ channel: 'engineering-lab', version: 1,
  type: 'set-title', text: '新标题' }, childOrigin)
document.querySelector('#remove-frame').addEventListener('click', () => {
  window.removeEventListener('message', receive)
  frame.remove()
}, { once: true })
```

在iframe已创建且ready后执行，不把它叠加到工作台已有监听造成重复。子页面还检查来源必须3570、source必须parent，只有合法set-title才写textContent。没有使用innerHTML或eval，所以标题里的标签作为文本，不变成可执行内容。

## 实际失败验证

test/messages.test.mjs使用真实解析函数，分别发送错误origin、错误source、版本二、额外字段和超长文本，全部应拒绝。它不是浏览器跨源测试，而是协议判断单测；真实页面再验证窗口引用与实际postMessage。两层对应起来，避免仅用一个手工构造事件宣称浏览器安全策略已实测。

旧iframe移除后应解除父监听，新iframe需要新的source引用。只改一个全局frame变量但不移除旧回调，可能让闭包行为混乱或重复更新；工作台removeFrame统一清理。页面卸载也会清理父监听，不让短暂界面长期保留窗口引用。

## 协议演进与资源

消息时间顺序也不自动等于业务因果。旧请求的status可能在新请求后到达，复杂交互应有受控请求标识或版本，更新前确认归属。文本字段通过校验只表示符合此协议，不能据此允许执行代码、跳转任意URL或写入受保护资源。

postMessage不自动提供业务确认、重试或去重。ready与status是当前协议，不是可靠消息队列；如果需要请求应答，应增加受限requestId、超时和幂等策略，不能无限重发。大量消息也会占主线程与内存，应限制频率、文本规模和处理成本，当前解析上限只是一层保护。

练习给错误来源消息加断言，确认UI不改变；再模拟子窗口导航或重建，说明为什么要重新绑定source。验收提交成功标题更新、伪造拒绝、版本限制和移除清理证据，明确targetOrigin、origin、source三者分别在哪一端生效。

[上一课](./62-iframe嵌入与隔离.md) · [下一课](./64-qiankun原理.md) · [阶段目录](./index.md)
