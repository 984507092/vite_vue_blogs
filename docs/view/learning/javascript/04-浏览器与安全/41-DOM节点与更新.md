---
title: "DOM：节点、查询、创建与安全更新"
description: "安全查询、创建和更新节点，区分静态集合、活动集合与节点生命周期。"
track: javascript
stage: 04-浏览器与安全
order: 41
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction
---

# DOM：节点、查询、创建与安全更新

HTML字符串是文本，DOM是浏览器中的节点树，二者不能直接等同。前置是对象与浏览器环境；本课学习查询、创建和更新，并从一开始区分文本展示与HTML执行。

## 节点与集合

Document、Element、Text等节点承担不同职责。querySelector返回首个匹配或null，querySelectorAll通常静态NodeList，某些getElements集合则实时变化。边修改边遍历实时集合可能跳项，先快照或使用明确更新策略。

DOM属性与HTML属性有映射但不完全相同，输入的value属性、当前value属性值和默认值可能不同。classList、dataset和属性API按用途选择，不把所有内容都拼进innerHTML。

## 完整浏览器实验

保存dom.html，用javascript-lab本机服务或其他可信静态服务打开：

```html
<!doctype html><meta charset="utf-8">
<label>标题 <input id="title" value="JavaScript"></label>
<button id="add">添加</button><ul id="list"></ul>
<script>
const list = document.querySelector('#list');
document.querySelector('#add').addEventListener('click', () => {
  const item = document.createElement('li');
  item.textContent = document.querySelector('#title').value;
  list.append(item);
});
</script>
```

输入包含尖括号的文本后点击，应显示原文字面量而不是执行HTML。代码完整但不含持久化和输入长度校验，项目阶段会补。Node没有document，不能用node dom.html验证界面。

## 更新与身份

replaceChildren可清空或替换子节点，append移动已有节点而非自动复制。节点身份关联监听器、焦点和用户输入，整段innerHTML重建会丢这些状态。小项目可重渲染列表，但要理解代价，复杂UI应按稳定键更新或使用框架。

DocumentFragment可组织多节点再插入，但不能未测量就宣称必然更快。真正性能还取决于布局读取、样式与节点数量。先保证语义和正确性，再量测。

## 生命周期与可访问性

查询时DOM尚未解析会得到null，脚本位置、defer或module影响时机。事件和资源在页面离开时清理，避免全局引用持有脱离节点。按钮、label和状态区使用语义元素，让键盘和辅助技术可用，不把可点击div当所有交互。

## 节点身份与焦点

重建列表会丢输入焦点、选择范围和节点监听，少量清单可接受也应测试。复杂表单按稳定id更新节点或使用框架协调，但框架也需正确key。不要把DOM结构当唯一业务状态，删除节点应同步store，否则刷新或重渲染又出现。

查询结果可能null，初始化时机与选择器错误分开处理。动态组件重复挂载需清理监听，脱离节点仍被闭包持有可能泄漏。语义元素和状态区让键盘与辅助技术理解变化，不只追求鼠标能点。

## 安全更新

用户标题用textContent，富文本使用成熟净化策略；字符串模板不自动转义。即使资料来自自己数据库，也可能原本由外部输入，不因持久化变可信。


## 动态更新的故障定位

列表显示错项时先查业务id、节点复用与状态，不只查CSS。append会移动现有节点，cloneNode也不自动复制所有监听和运行状态；复制DOM不是复制组件。输入焦点、选区与表单值都需真实操作验证。

外部文本即使保存过也不可信，textContent与受限属性构造更稳。为富文本建立单独净化流程，不让普通标题共享危险HTML入口。SSR时DOM访问放客户端生命周期，Node测试不具同一宿主。


## 集合是否会随DOM变化

querySelectorAll 返回的 NodeList 通常是静态结果，后来新增节点不会自动出现在已有结果中；某些 getElementsBy 系列返回的是活动集合，会随 DOM 改变。遍历活动集合时一边删除节点，索引可能移动而漏项。

需要稳定批处理时先复制为数组，或者明确反复操作首项。动态列表使用委派，不要每新增一行就重新给所有旧节点注册监听。DOM 引用本身也能保留已移除节点；销毁页面模块时清理监听与长期引用，避免“不可见”被误当成“已释放”。

## 练习与验收

给实验加删除、空状态和最大长度，使用createElement/textContent；测试恶意字符串不会执行。验收包含实际浏览器操作与节点结构，不用Node单测冒充DOM验收。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model/Introduction) · [阶段](./index) · [路线](../index)。

[上一课：取消：AbortController、超时和旧结果](../03-模块与异步/40-取消与AbortSignal.md) · [下一课：BOM：地址、历史与页面生命周期](./42-BOM地址与历史.md)

