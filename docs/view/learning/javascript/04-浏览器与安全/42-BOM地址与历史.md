---
title: "BOM：地址、历史与页面生命周期"
description: "同步页面地址和历史，验证直接进入、刷新、前进后退和监听销毁。"
track: javascript
stage: 04-浏览器与安全
order: 42
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/History_API
---

# BOM：地址、历史与页面生命周期

<MechanismDiagram id="browser-history-route-restoration" title="路由状态：URL驱动、并发切换与退出清理" />

**读图：** 图从地址变化进入解析和匹配，URL 中的查询、页码与筛选需要校验后恢复，不能仅存在组件局部变量里。路由驱动给每次切换建立任务身份，异步加载完成后只有当前任务可以提交界面；旧页面的监听和请求则应在退出时清理。pushState 本身不会像浏览器后退那样派发 popstate，驱动需要统一自己的导航入口与外部历史事件。刷新深链接还依赖服务器的回退或路由能力。

DOM管理页面节点，BOM通常指浏览器窗口、地址、历史等宿主能力集合，不是一套独立ECMAScript类型。前置是URL与DOM；本课理解location、history和导航事件，为简易路由做准备。

## 地址组成

URL包含协议、主机、路径、查询和片段，使用URL与URLSearchParams解析比字符串手切可靠。查询值仍是字符串，需要校验；片段通常不发送到服务器，但仍可影响客户端状态。外部跳转要验证协议和目标，不能把任意javascript URL当普通链接。

pushState增加历史项，replaceState修改当前项，通常不会自动触发popstate；用户前进后退会触发。hash变化有自己的事件与行为。路由器应明确状态如何从URL恢复，不能只点击时改界面而刷新后丢失。

## 完整浏览器实验

保存history.html，通过HTTP打开：

```html
<!doctype html><meta charset="utf-8">
<button id="next">切换查询</button><pre id="view"></pre>
<script>
function render() {
  const url = new URL(location.href);
  document.querySelector('#view').textContent = url.searchParams.get('topic') || '首页';
}
document.querySelector('#next').onclick = () => {
  const url = new URL(location.href);
  url.searchParams.set('topic', 'JavaScript');
  history.pushState({ topic: 'JavaScript' }, '', url);
  render();
};
addEventListener('popstate', render);
render();
</script>
```

点击显示JavaScript，后退恢复首页；pushState后显式render，因为不会自动popstate。服务器若不支持路径回退，真实history路由刷新可能404，hash方案则有不同取舍。

## 页面生命周期

load、DOMContentLoaded、visibilitychange和pagehide关注不同阶段。页面隐藏不等于永久卸载，浏览器缓存恢复也可能复用状态；不要只靠unload保存重要数据，它不可靠且影响体验。需要持久化时在状态变化中及时保存并处理失败。

定时器在后台可能节流，窗口大小和设备比例也会变化。BOM能力并非跨环境都有，SSR与Node代码要避免顶层window读取。使用适配层或生命周期访问，别用假window掩盖架构问题。

## 实际路由

URL应表达用户可分享和恢复的筛选、页码等状态，但密钥与敏感内容不放查询字符串。浏览器历史state不是服务器认证，前端路由守卫也不等于后端资源权限。刷新、后退、深链接与未知路由都需验收。

## 恢复与分享

URL表达可分享筛选时，首次加载、后退和刷新都从同一解析函数恢复；点击只改内存会形成假路由。参数校验失败回默认或显示错误，不能把任意值当模块路径。敏感搜索内容是否放URL需考虑历史和日志泄露。

replaceState不会自动触发所有路由监听，程序修改后显式同步；pushState保留返回路径，过多输入变化都push会污染历史。根据用户操作粒度选择，并测试滚动和焦点恢复。

## 宿主边界

SSR和Node没有window，组件顶层访问会失败；生命周期或注入适配器更稳。浏览器历史state不构成认证，后端仍校验资源权限。


## 未知与敏感状态

URL参数可能被手工修改，未知筛选、非法页码与编码错误都处理；不能把前端路由匹配当服务端授权。查询字符串进入历史与日志，密钥和隐私内容不放其中。

刷新、深链接、前进后退、replace与push分别测试。状态恢复与点击更新使用同一解析，避免两套规则；程序修改地址是否触发事件按API核对，不凭猜测。


## 地址改变与事件不是同一件事

history.pushState 和 replaceState 不会立即触发 popstate；用户前进后退或相应遍历发生时才按规则通知。修改 hash 通常触发 hashchange，但用 History API 改地址也不能假定得到相同事件。路由实现需要主动通知本次导航，再监听历史遍历，避免界面只在后退时刷新。

替换状态时还应保留应用约定的其他 URL 参数，不覆盖搜索、分页和锚点。刷新可恢复的数据放 URL 或持久存储，内存里可用的页面对象不会跨刷新存在。测试直接打开、刷新、前进和后退四条路径，而不只点击内部链接。

## 练习与验收

添加第二个查询参数并验证前进后退、刷新恢复；非法值回默认。验收解释push与replace差别、事件时机及服务器支持，不只看点击跳转成功。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/API/History_API) · [阶段](./index) · [路线](../index)。

[上一课：DOM：节点、查询、创建与安全更新](./41-DOM节点与更新.md) · [下一课：DOM事件：捕获、目标、冒泡与默认行为](./43-DOM事件传播.md)

