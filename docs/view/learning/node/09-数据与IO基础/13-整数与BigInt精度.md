---
title: "整数与 BigInt：安全范围、转换和协议"
description: "解释安全整数与大整数运算，避免先失真再转BigInt以及JSON直接序列化。"
track: "Node.js"
stage: "09-数据与IO基础"
order: 56
date: 2026-12-04
sources:
  - https://tc39.es/ecma262/multipage/ecmascript-data-types-and-values.html#sec-ecmascript-language-types-bigint-type
---

# 整数与 BigInt：安全范围、转换和协议

## 目标与前置

前置浮点精度。Number并不是任意大小整数容器，在安全整数范围内相邻整数可被精确区分，超出后可能两个不同数学整数落到同一个值。能打印一个整数、Number.isInteger为真，都不证明它原本精确保留；需要安全性判断和正确输入表示。

BigInt表示任意精度整数，受实际内存和计算资源限制，不表示任意精度小数。它适合大标识、计数和定点金额内部整数，不自动处理小数舍入、单位和JSON。先明确整数单位，再决定是否需要它，不把所有数字机械改成BigInt。

## 可运行范围实验

保存integers.mjs：

```js
const maximum=Number.MAX_SAFE_INTEGER;
console.log(maximum,Number.isSafeInteger(maximum));
console.log(maximum+1===maximum+2);
const wrong=BigInt(9007199254740993);
const exact=BigInt('9007199254740993');
console.log(wrong.toString(),exact.toString(),wrong===exact);
console.log(10n/3n,10n%3n);
console.log((exact+2n).toString());
try{console.log(1n+1);}catch(error){console.log('混算',error.name);}
const wire=JSON.stringify({id:exact.toString()});
console.log(wire,BigInt(JSON.parse(wire).id)===exact);
```

预期安全上限为真，超范围比较出现相等；先写不安全Number再转BigInt得到错误整数，直接文本构造才精确。整数除法截向零并有余数，普通数字与BigInt混合算术抛错；线上传文本能无损往返，但接收仍须校验格式与长度。

## 为什么转换时机至关重要

一旦数字在Number解析阶段舍入，之后无法从结果推回原文本。数据库超大id若JSON发成数字，前端可能早已丢精度，再调用BigInt也无济于事。协议使用十进制字符串，服务端和客户端都按规则解析，不接受指数、空白或无限位长度。

BigInt转Number也可能失真，只有确认范围安全时才可转换。比较与算术有不同兼容细节，教学优先保持同一表示，避免隐式转换造成难审查代码。对象字段的类型和单位写清，例如金额分、字节数与记录标识不能只因为都是整数就互换。

## 除法与负数不是财务政策

整数除法没有小数部分，余数用于分配剩余。负数截断方向不等于向下取整，也不等于四舍五入。税率、折扣与退款必须定义舍入规则，不能把语言运算符结果当产品规则。金额下一课采用非负分摊与明确前几份多一分，范围有意收窄。

大整数运算成本随位数增长，外部字符串必须限长，不能让用户提交百万位数字占CPU。类型正确不等于资源安全。普通小计数Number安全整数足够且使用方便，BigInt适合需要精确大整数，不是性能更好的通用替代。

## 练习与验收

为一个大id定义解析函数，只接受规范正十进制字符串，限制最多三十位；测试前导零、负号、指数、数字输入与超长。解析后用BigInt运算，输出再文本化，核对完全相同。

再对10n和负10n除3n写出商余数，解释它与业务舍入的差异。验收能指出安全整数检查、输入转换、单位、JSON与资源上限，避免“用了BigInt所以精度全解决”的过度结论。

## 单位与类型一起构成约束

一百可能表示一百元、一百分、一百字节或一百条记录。即使都用BigInt，混用仍能算出类型正确却业务错误结果。函数名、参数名和公开格式注明单位，必要时封装专门值对象或类型品牌，但构造入口仍需运行验证。

BigInt和Number的关系运算有某些允许情况，算术却不混合；教学优先显式转换并检查范围，不依赖复杂隐式规则。排序BigInt不能直接把差值当普通数字比较器，返回负一、零或一更清楚。JSON中id用文本后，客户端也不能为了显示顺手转Number再回写。

练习对一个三十位id做加一与文本往返，确认完全准确；再尝试转Number，解释为什么不该当作无损转换。验收同时检查表示、单位、运算、排序和传输，精确整数才不会在别处失去意义。

## 继续学习

[上一课](./12-IEEE754浮点精度.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./14-金额与定点处理.md)

