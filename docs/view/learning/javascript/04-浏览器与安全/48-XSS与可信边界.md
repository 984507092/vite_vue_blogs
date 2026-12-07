---
title: "XSS：数据进入可执行上下文"
description: "识别数据进入 HTML 等执行上下文的风险，用安全 DOM 出口和可信边界防护。"
track: javascript
stage: 04-浏览器与安全
order: 48
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS
---

# XSS：数据进入可执行上下文

<MechanismDiagram id="browser-xss-context-boundary" title="XSS：数据跨进可执行语法的位置" />

**读图：** 从左侧不可信输入出发，先确定输出到底进入什么语法。作为普通文本交给 textContent 或框架插值时，浏览器不会把该值当成一段新标签解析；作为 HTML、URL 或脚本片段时则有不同风险与校验方式。授权通过不代表内容可信，清洗 HTML 也不能代替 URL 协议白名单。右下强调服务器仍要按主体授权；CSP 是降低影响的额外防线，不是允许任意拼接脚本的理由。

用户输入一段文字，页面却执行了脚本，根因通常是把不可信数据放进可执行上下文。前置是DOM与字符串；本课讲源、危险汇和正确输出方式，不靠删除script单词当完整防护。

## 上下文决定处理

HTML正文、属性、URL、JavaScript和CSS是不同语法环境，需要相应编码与安全API。textContent用于普通文本，创建元素并设置受限属性更可控；innerHTML会解析标记，若必须支持富文本，应使用成熟净化方案并限制允许结构。

XSS可来自URL、服务端资料、本地存储和第三方内容，不只输入框。存储在自己数据库也不自动可信，历史数据与导入文档同样可能恶意。模板字符串不转义，JSON.stringify也不是HTML安全函数。

## 安全浏览器实验

保存safe-text.html，通过HTTP打开：

```html
<!doctype html><meta charset="utf-8">
<input id="input" value="<strong>这是文本</strong>"><button id="show">展示</button><pre id="result"></pre>
<script>
document.querySelector('#show').onclick = () => {
  document.querySelector('#result').textContent = document.querySelector('#input').value;
};
</script>
```

预期显示尖括号文本，不将其加粗或执行。实验不需要真实攻击载荷，验证数据被当文本即可。项目清单同样使用textContent，避免用户标题进入HTML解析。

## URL与属性

链接目标验证协议和必要域名，不允许任意javascript等执行形式；设置属性也不是所有属性都安全，例如事件处理属性。不要动态生成onclick字符串，使用addEventListener函数。DOM clobbering等问题还需要避免依赖任意命名全局。

CSP可增加防线，但不替代安全输出；Trusted Types等能力有环境与部署要求，按官方文档实施。Cookie的HttpOnly减少某类读取风险，也不让页面免疫XSS，因为攻击仍可能以用户身份操作。

## 实际边界

前端框架通常默认转义文本，但危险HTML接口、第三方组件和手工DOM操作仍可绕过。服务端输入校验与输出上下文处理相互补充，不能只在保存时“过滤一次”覆盖所有使用方式。

日志、预览和管理后台也要防护，不因只有管理员访问就放松。用户资料作为AI来源时，同样不能在前端直接渲染未净化HTML；提示注入与XSS是不同层风险，应分别控制。

## 多层输出语法

JSON编码、URL编码、HTML转义和shell转义不通用，跨层拼接最容易误用。优先结构化API与textContent，链接验证协议，事件用函数监听。富文本需求与普通标题分开，不为统一渲染把所有内容innerHTML。

框架默认转义有帮助，但危险HTML接口、第三方组件和手工DOM仍可绕过。CSP和Trusted Types是额外防线，不替代正确输出；部署政策也要实际测试。管理后台和日志预览同样可能受攻击。

## 验收证据

用无害标记文本确认未解析，覆盖URL、本地存储和导入资料来源。不要在真实用户环境执行恶意载荷证明风险，隔离测试即可验证危险汇未被调用。


## 防线组合

CSP减少某些脚本执行路径，HttpOnly限制脚本读部分Cookie，二者不修复所有DOM危险汇。攻击仍可能以用户身份操作，所以输出安全与后端授权都要做。框架默认转义有用，危险HTML接口需单独审查。

测试使用无害标记、事件未调用断言和隔离环境，不在真实用户页面执行破坏性载荷。资料预览、后台和日志同样纳入范围，可信度不因角色高而自动增加。


## 练习与验收

为标题、富文本和链接分别设计输出策略，测试本地存储恢复的同样文本。验收能指出危险汇与可信边界，不声称替换尖括号解决所有上下文。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS) · [阶段](./index) · [路线](../index)。

[上一课：Fetch：HTTP成功、响应体与跨域](./47-Fetch网络请求.md) · [下一课：原型污染：动态键合并与对象边界](./49-原型污染.md)

