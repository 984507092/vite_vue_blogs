---
title: Unicode：码点、编码单元与用户看到的字符
description: 区分 Unicode 字符编号、UTF 编码和字素簇，理解字符串长度为什么有多种答案。
track: computer
stage: 06-编码基础
order: 2
date: 2026-12-07
---

# Unicode：码点、编码单元与用户看到的字符

## 统一编号不等于固定字节数

Unicode 为世界各类文字和符号定义统一编号与相关规则。码点用 `U+` 加十六进制表示，例如 `A` 是 U+0041，`中` 是 U+4E2D。Unicode 码点空间到 U+10FFFF，部分位置用于代理项等用途，不能理解成每个编号都已经分配给一个可显示字符。

**字符编号与存储表示是两层问题。** 同一 Unicode 标量值可以用 UTF-8 或 UTF-16 编码，得到不同的字节或编码单元序列。Unicode 并不意味着“每个字固定两个字节”。[Unicode 官方 FAQ](https://www.unicode.org/faq/utf_bom.html) 将 UTF-8、UTF-16、UTF-32 明确区分为不同编码形式。

## 三种长度

| 观察对象 | 问的是什么 | 示例 `😀` |
| --- | --- | --- |
| UTF-16 编码单元 | JavaScript 字符串有几个 16 位单元 | 2 |
| Unicode 码点 | 编号序列有几个元素 | 1 |
| UTF-8 字节 | 编码后传输多少字节 | 4 |

还有用户感知的字符，即字素簇。一个字素簇可能由多个码点构成，例如字母加组合音标，或使用零宽连接符组合的 emoji。遍历码点比遍历 UTF-16 单元更接近字符，但仍不等于完整的用户感知字符分割。

## JavaScript 观察实验

```js
const text = 'A中😀';
console.log(text.length);
console.log([...text].length);
console.log(new TextEncoder().encode(text).length);
console.log([...text].map(c => c.codePointAt(0).toString(16)));
// 4
// 3
// 8
// ['41', '4e2d', '1f600']
```

`.length` 统计 UTF-16 编码单元；字符串迭代器在有效代理项对上按码点遍历。`TextEncoder` 则得到 UTF-8 字节。这个结果说明“限制 10 个字符”“限制 10 个字节”是两种完全不同的产品规则。[MDN：String.length](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/length) 说明了编码单元这一计数规则。

## 相同外观不保证相同序列

```js
const composed = '\u00e9';
const combined = 'e\u0301';
console.log(composed === combined);
console.log(composed.normalize('NFC') === combined.normalize('NFC'));
// false
// true
```

两个字符串可以显示得一样，但码点序列不同。搜索、去重和用户名策略可能需要规范化，选择之前要考虑业务语义；规范化也不能代替大小写规则、语言排序或安全标识策略。不要擅自规范化签名原文或必须保持精确字节的协议字段。

## 实际应用与误区

网络接口要约定编码；截取用户输入要考虑字素边界；文件大小要计算字节；存储列长度要看数据库的具体规则。用 `.slice(0, 1)` 截 emoji 可能拆开代理项对，用 `[...text]` 则仍可能拆开组合 emoji。支持 `Intl.Segmenter` 的环境可以按字素簇分割，具体兼容性应以目标运行环境为准。

## 自检

1. 为什么 `A中😀` 的 `.length`、码点数量和 UTF-8 字节数量都不同？
2. 两个显示一样的名字比较不相等时，除了字体，还应观察哪些数据？

[返回编码基础](./index.md) · [下一课：UTF-8](./03-UTF-8.md)
