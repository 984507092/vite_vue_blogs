---
title: Unicode 与字符串码点
description: 结合完整实验、数据边界和验收学习Unicode 与字符串码点。
---

# Unicode 与字符串码点

<MechanismDiagram id="es6-text-units-and-boundaries" title="文本处理：码元、码点与字素" />

**读图：** 文本编码为UTF-16码元序列，索引和许多查找、填充方法按码元工作；字符串迭代可将合法代理对按码点产出，但多个码点仍可能组成一个显示字素。箭头是不同解释层，不表示任意截断都可逆；网络字节预算还需按实际编码另算。

## length 不等于用户看到的字符数

JavaScript 字符串以 UTF-16 码元序列表示，length 统计码元。某些字符需要代理对，占两个码元；ES2015 字符串迭代可以按码点产出，但码点仍不等于人眼字素。组合重音和多码点 emoji 可能需要多个码点共同显示一个符号。

```js
const text = 'A😀'
console.log(text.length, [...text].length)
console.log(text.charCodeAt(1).toString(16), text.codePointAt(1).toString(16))
console.log(String.fromCodePoint(0x1f600))
const combined = 'e\u0301'
const precomposed = '\u00e9'
console.log(combined === precomposed, combined.normalize('NFC') === precomposed)
```

先看到码元长度三、码点数量二；charCodeAt 读一个码元，codePointAt 可以读取完整码点。两种外观相近的重音文本不一定按原序列相等，normalize 可以在明确规则下规范化。不要对所有身份字段随意归一化，业务协议可能需要保存原始文本和规范值。

## 输入长度与字节预算

昵称限制“二十个字符”究竟按码元、码点还是用户感知字素，需要产品定义。HTTP 请求体限制通常按字节，模型上下文按 token，又是不同单位。把字符串 length 当 UTF-8 字节数会让中文与 emoji 超限判断不正确。

ES2015 的 startsWith、endsWith、includes、repeat 等方法改善常见文本处理，但不自动提供本地化排序、字素分割或完整大小写匹配。Intl 的具体能力随标准版本和运行时不同，应作为独立工具核验，不把现代 Segmenter 说成 ES2015 原始功能。

## 切片与损坏边界

按码元 slice 可能把代理对切开，得到不完整序列；按 [...text] 切片能避免拆开单码点，却仍可能拆开组合字素。日志截断、短信计费、标题省略与数据库列限制各有不同口径，应该按实际要求选择策略。

网络编码还可能在字节块中拆开一个 UTF-8 字符，需要流式解码器保留状态。字符串迭代是在已经解码后的文本上工作，不能替代正确的字节解码；Node Buffer 与 TextDecoder 的角色要区分。

## 同一段文本为什么出现三种长度

UTF-16 码元是字符串索引的单位，码点是 Unicode 编码空间中的位置，字素则更接近用户看到的一个字符。它们分别回答存储访问、字符编码和显示切分的问题。ES2015 的字符串迭代器能把合法代理对合成一个产出，但不会把两个组合码点进一步识别为一个字素。

```js
const smile = '😀'
const accent = 'e\u0301'
console.log(smile.length, [...smile].length)
console.log(smile.slice(0, 1).charCodeAt(0).toString(16))
console.log([...smile][0] === smile)
console.log(accent.length, [...accent].length, accent.normalize('NFC').length)
```

运行 `node unicode-units.mjs` 得到 `2 1`、`d83d`、`true` 和 `2 2 1`。切片只留下高代理码元，控制台可能用替换符显示它，因此用十六进制更能说明问题。组合重音本来是两个码点，NFC 在该例中合成为一个预组字符；这不意味着所有字素都能靠规范化变成单码点。

规范化还会改变比较口径，应决定是否同时保存原始展示文本与规范化索引。用户名搜索可以使用约定的规范形式，签名原文、密码或外部区分序列的标识则不能擅自改写。测试至少列出长度单位、规范化形式和截断要求，避免前端按码点限制、后端按码元拒绝、数据库再按字节报错。编码一致性属于接口契约，不能靠“看起来一样”来验收。

## 练习与验收

对英文、中文、emoji、组合重音和家庭 emoji 分别记录码元数、码点数与 UTF-8 字节数。再测试截断是否破坏显示。验收先说单位，再说算法，不以一个“支持 Unicode”的标签替代所有文本正确性。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [项目源码](/learning/es6-lab.zip)

[上一课：Reflect](../04-迭代与模块/24-Reflect.md) · [下一课：正则uy](./26-正则uy.md)

