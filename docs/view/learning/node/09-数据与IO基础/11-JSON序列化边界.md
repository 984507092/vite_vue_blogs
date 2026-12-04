---
title: "JSON 序列化边界：哪些值会变、会丢、会失败"
description: "用真实对照理解undefined、BigInt、循环、日期和数字精度，设计传输契约。"
track: "Node.js"
stage: "09-数据与IO基础"
order: 54
date: 2026-12-04
sources:
  - https://tc39.es/ecma262/multipage/structured-data.html#sec-json-object
---

# JSON 序列化边界：哪些值会变、会丢、会失败

## 目标与前置

前置对象、数组和文本。JSON是一种数据交换语法，不是把任意JavaScript对象原样搬到网络。它有对象、数组、文本、数字、布尔和空值，没有函数、符号、原型、Map身份或任意大整数。序列化与解析会改变某些值，必须在接口契约中决定怎样表示。

JSON.parse只验证语法，不验证一篇文章必需哪些字段，也不保证数字在业务范围。解析成功的数组可能包含数字和空值，仍需运行schema；将结果强制视为实体不执行任何校验。HTTP正文限额也在解析前，不能等读完巨大数据才说拒绝。

## 完整边界实验

保存json.mjs：

```js
const value={
  omitted:undefined,
  explicit:null,
  invalid:NaN,
  infinite:Infinity,
  date:new Date('2026-12-04T00:00:00.000Z'),
  map:new Map([['a',1]]),
  fn(){return 1;}
};
const serialized=JSON.stringify(value);
console.log(serialized);
const parsed=JSON.parse(serialized);
console.log(typeof parsed.date,parsed.map);
console.log(JSON.stringify([undefined,NaN,Infinity]));
try{JSON.stringify({amount:1n});}catch(error){console.log('BigInt',error.name);}
const cycle={};
cycle.self=cycle;
try{JSON.stringify(cycle);}catch(error){console.log('循环',error.name);}
```

预期对象缺失值与方法被忽略，非有限数变空值，日期变文本，Map通常空对象；数组中不可表示项可能变空值；BigInt和循环引用抛类型错误。知道这些变化，才能解释为什么JSON往返不是万能深拷贝，也不是无损存储任意状态。

## 数字文本也可能在解析时失真

JSON数字由JavaScript常用解析落成Number，超过安全整数范围可能已经丢精度。后面再转BigInt来不及恢复原数字，金额和超大标识应在协议用十进制字符串或明确其他方案。不是服务器写了很多位数字，客户端就一定精确保留。

日期字符串也不会自动变Date，时区与格式需规则；Map转条目数组后才能重建，键若是对象身份跨进程也不再相同。序列化契约应偏向简单公开数据，而非把服务客户端、连接和类实例直接扔进响应。

## 更新与公开返回的语义

对象字段省略、空值、空串不同。PATCH中省略可表示不改，空值可表示清空，具体按字段决定；内部undefined经JSON可能根本不发送，不能指望远端知道“我明确给了undefined”。前后端同时定义，测试原始线上字符串。

类型里移除密码字段不会删真实对象，序列化仍可能泄露。构造允许字段的新对象，错误不返回完整请求和内部连接信息。JSON会转义引号和换行，手工拼接用户文本会破坏语法与帧边界，应使用序列化函数。

## 失败与练习验收

坏JSON是语法错误，合法JSON结构错是验证错误，字段合法但无权限是业务授权，不能都混成一个“解析失败”。测试分别破坏一层，避免一个坏请求同时失败多个条件。保存文件也要区分缺失与损坏，不能解析失败就返回空数组覆盖历史。

练习设计金额、日期和大整数id的公开格式，序列化再解析核对；增加循环、未知字段与省略更新。验收能够列出会保留、会转换、会丢失、会拒绝四类值，说明自己的协议只支持哪一部分，不把JSON当运行对象的镜像。

## 克隆、存储和协议不应混成一个操作

JSON往返会删除或改变某些值，所以不能当任意对象深拷贝。结构克隆支持更多内建数据，却也不是保存类行为和连接的万能方案。选择方式先定义允许值域：公开API偏简单JSON，状态快照限制可克隆数据，服务对象不进入序列化。知道边界比找一个“深拷贝函数”名字重要。

解析出的对象还可能带危险键或不必要内部字段，不能递归合并到全局配置或实体。白名单构造输出，未知字段按政策拒绝或忽略，保持一致。合法语法不证明可安全用作路径、SQL、HTML或终端命令，各使用场景仍有专门边界。

练习把实体中秘密字段从类型视图隐藏后直接序列化，再真实投影对照；两份JSON区别就是运行证据。验收说明序列化改变了什么、解析证明了什么、业务还没证明什么。

## 继续学习

[上一课](./10-二进制与文本.md) · [本阶段](./index.md) · [路线总览](../index.md) · [下一课](./12-IEEE754浮点精度.md)

