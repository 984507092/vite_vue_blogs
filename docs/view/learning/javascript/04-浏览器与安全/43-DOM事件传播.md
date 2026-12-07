---
title: "DOM事件：捕获、目标、冒泡与默认行为"
description: "实验捕获、目标、冒泡和默认行为，区分 target、currentTarget 与阻止策略。"
track: javascript
stage: 04-浏览器与安全
order: 43
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling
---

# DOM事件：捕获、目标、冒泡与默认行为

<MechanismDiagram id="javascript-event-delegation-boundary" title="事件委派：传播路径与目标归属" />

**读图：** 左列箭头描述可传播事件沿树经过捕获、目标与冒泡阶段；并非所有事件都冒泡，监听器选项也影响执行。右列是容器监听器自己的处理顺序：从实际 target 向上找操作元素，再验证它确实属于当前容器和预期列表，最后用稳定 id 发出业务动作。preventDefault 控制可取消的默认动作，stopPropagation 控制传播，二者不能互相替代。

点击按钮却触发外层处理，stopPropagation和preventDefault该用哪个？前置是DOM树，本课按传播阶段解释事件，而不把两个方法都称“阻止事件”。

## 传播路径

可冒泡事件通常经历捕获、目标与冒泡，监听器capture选项决定阶段。target是实际触发目标，currentTarget是当前监听器注册位置；嵌套图标点击时二者可能不同。并非所有事件都冒泡，不能对任何API套同一规则。

preventDefault阻止可取消默认行为，如表单提交导航；stopPropagation阻止后续路径传播，不自动阻止默认行为；stopImmediatePropagation还影响同节点其他监听器。被动监听器中不能按普通方式阻止默认滚动，选择前先理解性能和交互需求。

## 完整实验

保存events.html，通过HTTP打开：

```html
<!doctype html><meta charset="utf-8">
<div id="outer"><button id="inner">点击</button></div><pre id="log"></pre>
<script>
const log = text => document.querySelector('#log').textContent += text + '\n';
const outer = document.querySelector('#outer');
outer.addEventListener('click', () => log('capture'), { capture: true });
outer.addEventListener('click', event => log('bubble:' + event.target.id));
document.querySelector('#inner').addEventListener('click', event => log('target:' + event.currentTarget.id));
</script>
```

点击按钮预期capture、target、bubble。在目标监听加stopPropagation后外层冒泡不执行，已经发生的捕获不会倒退撤销。默认行为需要另行测试表单或链接。

## 监听身份与清理

removeEventListener需要相同回调身份与相关capture设置，临时bind或新箭头无法移除旧函数。once适合一次监听，signal可关联AbortController清理；成功路径也要释放其他资源。不要重复注册全局事件造成多次处理。

event对象属性只在相应阶段有意义，异步回调里想保留currentTarget应先保存必要值。不是所有事件对象都适合序列化或长期存储，提取业务数据更清楚。

## 语义与可访问性

点击可触发不代表键盘可操作，用button、form等语义元素获得合理默认行为。不要一律preventDefault破坏导航和表单体验，也不要为修局部问题全局stopPropagation。事件策略应服务实际交互。

## 传播与默认的独立性

stopPropagation不阻止链接导航，preventDefault也不阻止其他监听器；两者作用层不同。某事件不可取消时preventDefault无效，被动监听也有限制。不要为修一个嵌套按钮全局截断传播，可能破坏组件和可访问行为。

同一节点多个监听器顺序、once和signal生命周期应测试。移除需要相同回调身份，现场新箭头无效；bind也会新建函数。事件对象不宜长期存储，异步需要的数据先提取。

## 真实输入

键盘、触摸和辅助技术可能触发不同事件路径，button/form提供合理默认。不能仅看click就认定交互完整；焦点、提交与取消行为也属验收。


## 表单语义实验

给form submit监听preventDefault，可阻导航但其他监听仍执行；给嵌套click stopPropagation不会自动取消按钮提交。分别测试才能理解两种控制。优先使用语义按钮与表单，键盘Enter也应可完成。

被动监听适合不取消的滚动等场景，不是全局性能开关。stopImmediatePropagation影响同节点其他监听，过度使用会破坏组件协作，尽量缩小范围并记录理由。


## 传播与默认行为分开验证

stopPropagation 阻止后续传播，不等于取消浏览器默认动作；preventDefault 请求取消可取消的默认行为，也不自动阻止其他监听。被动监听不能按普通方式取消默认行为，因此不能只看到代码调用就宣称滚动已阻止。

回调中 currentTarget 代表当前监听所在元素，target 是事件目标，嵌套按钮内图标经常使两者不同。异步继续时不要依赖 currentTarget 仍保持原值，需要的元素先保存。练习给表单按钮声明 type，分别验证提交默认行为与父节点日志，避免用阻止传播掩盖按钮类型错误。

## 练习与验收

为表单比较阻传播与阻默认，记录target/currentTarget；注册后取消监听验证不再触发。验收能画传播路径，解释不同方法及非冒泡事件边界。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Scripting/Event_bubbling) · [阶段](./index) · [路线](../index)。

[上一课：BOM：地址、历史与页面生命周期](./42-BOM地址与历史.md) · [下一课：事件委派：动态列表与目标归属](./44-事件委派.md)

