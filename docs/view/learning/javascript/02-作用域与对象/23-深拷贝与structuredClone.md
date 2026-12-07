---
title: "深拷贝：对象图、环与structuredClone"
description: "把深拷贝看作对象图复制，验证环、共享身份及 structuredClone 的支持边界。"
track: javascript
stage: 02-作用域与对象
order: 23
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone
---

# 深拷贝：对象图、环与structuredClone

<MechanismDiagram id="javascript-clone-object-graph" title="复制的是对象图，而不只是树" />

**读图：** 左列比较原对象与浅拷贝容器：容器身份不同，嵌套引用仍指向同一个对象，所以修改内部对象会被双方观察。右列是深拷贝的身份表：先为源对象建立副本并登记，再复制子边；遇到已登记对象直接复用副本，才能同时保留环与多处共享。类型分派决定哪些内建对象受支持，复制失败必须显式暴露，不能静默变成空对象。

深拷贝不是“递归所有键”这么简单。对象可能自引用，两个属性指向同一子对象，也可能包含Map、Date、函数和私有字段。前置是浅拷贝；本课先定义支持范围，再讨论工具选择。

## 从树到图

普通嵌套示例像树，真实对象是图。递归不记录已访问对象会遇环无限执行；每次都创建新副本又会破坏共享身份。WeakMap把原对象映射到副本，在遍历子属性前登记，既终止环又保留同一子对象只克隆一次。

函数通常不复制代码与闭包，保留原函数引用还是拒绝必须声明。自定义类内部槽、DOM、WeakMap和Promise等不能靠Object.create原型完整复制。教学工具不应承诺任意JavaScript对象都可安全克隆。

## 完整实验

保存clone-basics.mjs，运行node clone-basics.mjs：

```js
const child = { score: 1 };
const original = { first: child, second: child, date: new Date(0) };
original.self = original;
const copy = structuredClone(original);
console.log(copy !== original, copy.self === copy);
console.log(copy.first === copy.second, copy.first !== child);
console.log(copy.date instanceof Date, copy.date.getTime());
try { structuredClone({ callback() {} }); } catch (error) { console.log(error.name); }
```

预期身份隔离、环和共享保留、Date保留，函数触发DataCloneError。Node22+有相应全局能力，浏览器支持与可转移类型按宿主文档核对。它不是保留全部原型和描述符的通用复制器。

## JSON往返的局限

JSON丢函数、undefined和Symbol等信息，对BigInt或环可能失败，Date变字符串，Map/Set通常不按预期表示，NaN等也有转换。适合明确JSON数据契约，不适合宣称深拷贝任意对象。序列化还可能调用toJSON，结果由对象行为影响。

structuredClone支持较多结构与环，也有不能克隆类型；transfer可转移某些资源所有权，使原缓冲不可再用，不是普通复制。性能和内存要按实际数据量测，不默认哪种永远最快。

## 手写实现的价值

课程项目实现普通对象、描述符、Symbol、Map/Set、Date/RegExp与缓冲映射，拒绝部分不支持类型。目的是理解对象图和身份，不是替代规范全部能力。访问器描述符保留函数引用，不执行getter；这也意味着闭包仍共享。

非常深结构即使有环检测仍可能栈溢出，外部输入需深度与大小限制。深拷贝也不是安全净化，恶意原型或函数引用不会自动变可信。需要JSON输入时先按schema规范化更可靠。

## 对象图的测试标准

克隆正确不只是深度相等，还要保留内部共享与环，同时与原对象隔离。两个原属性指向同一对象，副本中也应指同一新对象；Map键若被克隆，相关值引用应一致。测试这些关系能发现很多递归简版缺陷。

支持类型越多，内部槽与资源语义越复杂。文件句柄、DOM、私有字段和函数闭包不能凭普通属性恢复；拒绝比伪造看似正常对象更安全。文档明确边界，生产优先成熟内建或受限数据模型。

## 资源与安全

深克隆巨大对象可能阻塞和占双倍以上峰值内存，外部输入限制大小与深度。克隆保留恶意函数引用或原型也不等于净化，schema白名单与授权是另一层。


## 转移与复制

structuredClone的transfer可把某些buffer所有权转移，原对象可能失去可用数据；这是优化通信的手段，不等同深复制。选择前明确谁还需要原资源，测试转移后状态。不同宿主支持类型按官方核对。

函数闭包、DOM和私有实例没有通用复制语义，拒绝是合理结果。不要为让测试全绿把不支持类型原样返回又宣称隔离，文档必须说明共享与拒绝。


## 练习与验收

测试环、共享子对象、Symbol、不可枚举、Date、Map与不支持类实例。验收不仅比较内容，也比较身份关系和描述符；说明生产中何时直接用structuredClone，何时按修改路径浅复制。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone) · [阶段](./index) · [路线](../index)。

[上一课：浅拷贝：复制容器与共享内部对象](./22-浅拷贝与共享身份.md) · [下一课：解构：绑定选择、默认值与剩余属性](./24-解构与展开.md)

