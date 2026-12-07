---
title: "HTML语义与表单"
description: "用语义结构、标签关联与原生表单提交构建可访问、可校验的任务输入。"
track: fullstack
stage: "03-前端应用开发"
order: 1
date: 2026-12-07
sources:
  - "https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Your_first_form"
  - "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form"
---

# HTML语义与表单

<MechanismDiagram id="fullstack-form-submit-state" title="表单提交：输入、请求与确认状态" />

**读图：** 从编辑态提交时，先执行原生约束及业务校验，不通过就关联字段错误并保留输入。通过后才进入提交中，限制重复动作并等待真实 API 结果；收到可确认成功才能进入成功态。失败回到可修改状态，网络结果未知时应按原操作身份核对而不是重复创建。name 决定可序列化字段，label 帮助聚焦与命名；演示仅显示待发送文本时，不能跨过请求节点宣称已经持久化。

## 目标与前置

HTML 描述内容的结构与含义。语义化表示使用合适元素表达角色，例如标题用 h1、导航用 nav、动作使用 button。理解浏览器渲染之后，本篇建立一个任务表单，观察标签、输入和提交事件如何协作；把例子保存为 form.html，用现代浏览器直接打开。

## 原生元素已经带有行为

button 可被键盘聚焦，支持点击和键盘激活；把 div 画成按钮并不会自动得到这些行为。a 表达导航，应提供 href；button 表达操作。main 标明主体，标题层级组织内容，语义既帮助浏览器，也帮助读屏软件和自动化测试定位页面。

表单里的 label 通过 for 对应输入的 id；点击标签即可聚焦输入。name 决定输入在表单数据中的字段名，id 本身不负责序列化。required、maxlength 等提供基础约束，type=email 提供格式检查，但浏览器规则不能取代服务端验证。

## 建立可提交的输入

~~~html
<!-- form.html -->
<!doctype html>
<meta charset="utf-8">
<title>创建任务</title>
<main>
  <h1>WorkspaceHub 任务</h1>
  <form id="task-form">
    <label for="title">任务标题</label>
    <input id="title" name="title" required maxlength="80"
           aria-describedby="title-help">
    <p id="title-help">填写 1 到 80 个字符；提交后可继续修改。</p>
    <button type="submit">创建</button>
    <p id="feedback" role="status"></p>
  </form>
</main>
<script>
  const form = document.querySelector("#task-form");
  form.addEventListener("submit", event => {
    event.preventDefault();
    const title = String(new FormData(form).get("title")).trim();
    document.querySelector("#feedback").textContent =
      title ? "待发送任务：" + title : "标题不能只有空白";
  });
</script>
~~~

空输入提交时，浏览器通常阻止提交并提示必填；输入文字后按 Enter，应显示待发送任务。preventDefault 取消原生页面跳转，脚本接管数据处理。这里只展示准备好的数据，没有发送请求，因此不能把提示当作持久化成功。空白字符串能通过 required，所以脚本又检查了 trim 后的业务规则。

反馈通过 textContent 写入，用户输入不会被当作 HTML 执行。不要为了让标题“支持格式”就直接插入 innerHTML；展示富文本需要另行定义允许的结构和清洗方案。

## 表单状态与架构边界

真实表单至少有编辑、提交中、成功和失败状态。提交中可以阻止重复提交，失败应保留输入，服务端字段错误应关联回具体控件；网络失败不代表服务端没创建成功，还需要重试规则。成功提示应在收到可确认结果以后出现。

输入状态通常保留在页面或组件，别一开始就放进全局 store。只有跨页面共享、需要恢复或多组件协作时，才扩大状态范围。原生表单行为还能支持无脚本退化方案，是否采用取决于产品架构，但语义仍然有益。

## 练习与验收

disabled 控件通常不会进入 FormData，而 readonly 控件仍可能提交，这会影响服务端实际收到的字段。表单里的非提交按钮应显式写 type="button"，因为默认按钮类型可能触发提交。用 placeholder 替代标签也不可靠，输入后提示消失，用户难以回忆字段含义。

增加优先级 select 和截止日期输入，确保每个控件有可见标签与 name。只用键盘完成填写和提交，确认 Enter 不会意外触发删除等其他按钮。验收时说明 id、name、label 的职责，并列出前端通过校验但服务端仍应拒绝的两种输入。

## 官方参考

[第一份表单](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Your_first_form) 介绍结构；[form 元素](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form) 定义提交机制。

[返回本阶段](./index.md) · [返回全栈课程](../index.md)
