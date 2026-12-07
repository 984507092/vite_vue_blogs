---
title: "边缘空白：清理规则与原文保留"
description: "边缘空白：清理规则与原文保留的执行机制、边界与可运行实验。"
track: es6
stage: 07-字符串与正则进阶
order: 36
date: 2026-12-07
sources:
  - https://tc39.es/ecma262/multipage/text-processing.html#sec-string.prototype.trimstart
---

# 边缘空白：清理规则与原文保留

<MechanismDiagram id="es6-text-units-and-boundaries" title="文本处理：码元、码点与字素" />

**读图：** 文本编码为UTF-16码元序列，索引和许多查找、填充方法按码元工作；字符串迭代可将合法代理对按码点产出，但多个码点仍可能组成一个显示字素。箭头是不同解释层，不表示任意截断都可逆；网络字节预算还需按实际编码另算。

**标准范围：ES2019。** 实验基线为 Node.js 24，现代运行时支持不等于原始 ES2015。

## 清理是协议选择
前置是字符串不可变。trim、trimStart、trimEnd分别删除两端、开头或结尾的规范空白与行终止符，返回新串。trim来自更早标准，两个方向方法在ES2019定名，不要全称ES6新增。历史trimLeft/trimRight是兼容别名，名称不表示会按文字书写方向自动调整。

清理常用于用户标签与展示标题，但不能无条件套到密码、签名正文、代码块和外部资源ID。输入前后空白是否有意义，应由协议决定；规范化改变数据以后还要重新判断是否为空和是否越界。先校验未清理长度再存清理结果，也可能与预期不一致。

## 可运行实验
保存 trim.mjs，执行 `node trim.mjs`：
```js
import assert from 'node:assert/strict'
const original = '\t  title\r\n'
assert.equal(original.trimStart(), 'title\r\n')
assert.equal(original.trimEnd(), '\t  title')
assert.equal(original.trim(), 'title')
assert.equal('\u00a0name\u00a0'.trim(), 'name')
assert.equal('\u200bname\u200b'.trim(), '\u200bname\u200b')
assert.equal(original.startsWith('\t'), true)
console.log('edge whitespace rules: passed')
```
预期通过。不换行空格属于可清理范围，零宽空格并不因肉眼不可见就一定被trim移除。排查“相同标题无法匹配”时可打印码点，而不是继续堆trim调用；调用十次也不会改变不在集合里的字符。

## 与搜索、存储的关系
可以同时保存原始正文与规范化搜索键，但要明确哪一个用于展示、签名和唯一性。把大小写、空白和Unicode归一化混在一起，可能将原本不同的标识合并。若数据库按某种排序规则判断唯一，应用预处理还须与之对应。

不要用trim证明数据安全。恶意HTML去掉空白仍可能危险，路径去空白也没有完成目录归属检查。规范化仅解决约定文本形态，输出上下文转义与授权必须在相应层处理。对巨大输入，应先限制原始体积，避免清理前已经占用过多内存。

## 练习与验收
为标题定义“去边缘空白后1到100码元”的规则，另为正文定义保留换行的规则。分别测试空白、制表、不可见码点与正常中文。验收说明原文是否保留、检查先后与失败结果，不将所有字段统一调用trim。

[本阶段目录](./index.md) · [ES6 与现代 JavaScript 路线](../index.md)

[上一课：填充字符串：目标长度与截断](./35-padStart与padEnd.md) · [下一课：replaceAll：匹配范围与替换值](./37-replaceAll与替换协议.md)

