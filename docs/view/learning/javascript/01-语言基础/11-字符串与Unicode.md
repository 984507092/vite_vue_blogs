---
title: "字符串与Unicode：模板、编码和可见字符"
description: "区分 UTF-16 单元、码点与可见字符，正确处理模板、长度、截取与输入限额。"
track: javascript
stage: 01-语言基础
order: 11
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String
---

# 字符串与Unicode：模板、编码和可见字符

<MechanismDiagram id="fullstack-utf8-stream-boundary" title="文字经过网络：码元、码点与字节分块" />

**读图：** JavaScript 字符串按 UTF-16 码元组织，编码器将字符串转换成 UTF-8 字节后，网络分块可以发生在任意字节位置。若把 E4 B8 与 AD 分别当作完整字符串解码，就可能得到替换字符；流式解码器保留未完成序列，等下一块后恢复“中”。随后还要按 SSE 或其他消息协议收集完整记录，字节块、字符与业务事件三种边界彼此独立。

一个emoji的length为什么是二，用户看到一个字却可能占更多码点？前置是基本类型；本课把UTF-16代码单元、Unicode码点、用户可见字素与字节分开，避免截断姓名和错误估算长度。

## 字符串的单位

JavaScript字符串以UTF-16代码单元索引，length不等于屏幕字符数。for...of按码点迭代，但组合emoji和带组合音标的字素仍可能多个码点；需要用户可见字符时可考虑Intl.Segmenter，并核对运行环境。编码为UTF-8后的字节数又是另一单位。

字符串不可变，slice、replace等返回新值。模板字符串支持插值与换行，不自动做HTML转义；把用户输入插入innerHTML仍可能XSS。模板适合生成普通文本，DOM展示优先textContent。

## 完整实验

保存strings.mjs，运行node strings.mjs：

```js
const text = 'A🙂中';
console.log(text.length, [...text].length);
console.log(new TextEncoder().encode(text).length);
const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' });
console.log([...segmenter.segment('👨‍👩‍👧‍👦')].length);
const name = '  JavaScript  ';
console.log(name.trim().toLowerCase(), name);
console.log(`主题：${name.trim()}\n状态：学习中`);
```

预期代码单元四、码点三，UTF-8八字节，家庭emoji字素一；原字符串不变。具体字体显示不能由字符串计数完全推断，终端也可能不支持某字形。

## 搜索与规范化

includes、startsWith等按字符序列匹配，不自动忽略大小写或重音。需要不区分大小写可显式规范化，但不同语言规则可能复杂；Intl.Collator适合某些排序比较。Unicode normalize可统一部分等价表示，不是把所有相似字符变一样。

用户名称、密码和标识符的规范化策略不同，不能全局trim与lowercase。例如密码空格可能有意义，路径大小写也依环境。输入限制要说明按字节、代码单元还是字素，接口与界面一致。

## 转义不是一回事

JavaScript字符串转义、JSON编码、URL编码和HTML转义解决不同语法问题。JSON.stringify不等于shell转义，encodeURIComponent不等于安全HTML。把数据交给对应结构化API，避免手工拼接跨多层语法。

日志中换行与控制字符可能伪造多条记录，外部文本需要按日志格式编码。正则处理文本时也要考虑Unicode，下一课专门讲。不要用任意replace就宣称完全清洗安全。

## 用户可见长度

输入上限要说明单位。后端按UTF-8字节限制、前端按代码单元显示剩余，用户可能遇到看似未超却被拒绝。可以分别控制存储字节与可见字素，并给具体说明；文件和网络限额也不能直接用字符串length代替。

Unicode相似字符还可能用于混淆标识符，规范化并不能解决所有视觉欺骗。用户名、路径与安全令牌采用不同策略，不一律lowercase或去空白。密码等字段尤其不能随意改变用户输入。

## 跨语法边界

将字符串放URL、HTML、JSON或shell时分别使用结构化API和正确编码。一个转义函数不能通吃全部上下文，模板字符串本身没有安全保证；这类边界比字符串方法熟练度更影响真实应用。


## 搜索与展示分离

为了搜索可生成小写规范化副本，原始标题仍保留展示，避免用户名称被不可逆改写。排序使用语言规则时也说明环境差异，不能把字节序当所有语言自然顺序。后端与前端长度约束一致，错误提示指出单位。

日志编码外部换行和控制字符，避免伪造多条记录；URL、HTML和JSON各用自己的结构API，不把一个replace当万能安全函数。字符串处理的真正边界常在跨语法使用处。


## 练习与验收

对中文、英文、组合音标和emoji分别记录length、码点、字素和UTF-8字节。实现按字素截取标题并保留原文。验收说明用户可见长度与网络限额不同，模板插值不自动防XSS。

官方核验日期：2026-12-04。[MDN原始参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String) · [本阶段](./index) · [完整路线](../index)。

[上一课：对象与属性：键、描述符和身份](./10-对象与属性.md) · [下一课：正则表达式：匹配、分组与边界](./12-正则表达式.md)

