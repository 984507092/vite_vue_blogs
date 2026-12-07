---
title: "CommonJS：require、导出对象和缓存"
description: "实验 require 缓存及 exports 身份，判断导出替换和 ESM 迁移的边界。"
track: javascript
stage: 03-模块与异步
order: 31
date: 2026-12-04
sources:
  - https://nodejs.org/api/modules.html
---

# CommonJS：require、导出对象和缓存

<MechanismDiagram id="javascript-module-cycle-initialization" title="模块循环：连接成功不等于值已初始化" />

**读图：** 两列比较相同循环关系中的不同机制。ESM 先建立模块与导出绑定关系，再按依赖求值；在初始化完成前读取词法绑定可能触发暂时性死区。CommonJS 在首次 require 时执行模块，循环返回时可能取得尚未填完的导出对象；后续重赋 module.exports 也不会神奇替换别人已保存的旧引用。错误发生在读取或使用的时点，打包成功不能证明循环初始化安全。

Node旧项目常用require和module.exports，为什么exports赋新对象后没生效？CommonJS围绕模块执行与导出对象工作，前置是对象身份与ESM。本课使用.cjs明确环境，不把两套模块语义混写。

## exports与module.exports

模块包装提供require、module和exports等局部值。exports初始引用module.exports，修改exports.name会改同一对象；给exports重新赋值只改局部绑定，不会自动替换module.exports。真正替换导出用module.exports=value。

require通常同步加载并返回导出，模块缓存使后续require复用实例。顶层状态可共享，也可能导致测试串状态。文件路径、解析和包条件由Node规则决定，不应手工清缓存作为日常业务架构。

## 完整实验

保存counter.cjs：

```js
let count = 0;
exports.next = () => ++count;
exports.current = () => count;
exports = { wrong: true };
```

保存cjs-demo.cjs，运行node cjs-demo.cjs：

```js
const first = require('./counter.cjs');
const second = require('./counter.cjs');
console.log(first === second, first.next(), second.current());
console.log(first.wrong);
```

预期true、一、一、undefined。局部exports重绑没有改变对外对象。导出函数或类同样可用module.exports，不必包成对象。

## 与ESM区别

CommonJS执行时获取导出值，ESM链接实时绑定，循环依赖表现不同。混用时命名导出推断、默认接口与异步加载有宿主细节，不能把所有导入都视等价。迁移先确认包类型与公共入口，逐步验证消费者，不同时改所有文件后靠猜。

CommonJS可在函数内部条件require，静态分析难度通常高于ESM；打包工具可能转换，但原生浏览器不支持require。不要在前端源码随意依赖Node模块，除非构建与运行环境明确提供。

## 缓存与测试

模块单例只在相应进程和解析实例范围，多个进程、不同路径或环境可能不是同一个实例。全局状态会让测试顺序影响结果，优先导出工厂创建隔离实例。热重载与缓存修改属于工具机制，不作为持久状态方案。

require不代表读取任意文件都安全，外部参数不能直接拼成模块路径执行。配置应解析数据而非加载用户指定脚本；依赖安全课会进一步说明。

## 缓存范围与隔离

require缓存按解析模块身份管理，同名包的不同副本可能有不同状态，多个进程也不共享。测试依赖单例时容易顺序污染，导出创建函数通常更可控。删除require.cache可用于特殊工具，不应当日常业务重置的唯一方式。

ESM与CommonJS互操作有版本与宿主细节，命名导出推断不总等价真实绑定。迁移先保留公共接口和测试，再逐模块改，避免同时升级依赖与加载机制后无法归因。

## 执行安全

require路径如果由用户控制可能加载代码，不等同读取配置。允许外部配置时解析JSON等数据并校验，别把任意模块执行能力暴露给请求。


## 迁移步骤

先确认包type、扩展名和入口消费者，再改单个模块，测试默认导出与命名访问。不要把require机械替换import后忽略同步异步和缓存语义。保留冷启动用例，热更新已加载状态可能掩盖错误。

Node模块不是浏览器原生API，前端需要构建适配或替代实现。包能安装不代表运行环境支持fs等能力，依赖边界写清。


## 导出替换的时机

require 返回当时的 module.exports 引用。若模块后来在异步回调里重新给 module.exports 赋新对象，已经取得旧对象的消费者不会自动切到新对象。想提供后续变化，应稳定导出接口并明确更新方法，而不是把重新赋值当实时绑定。

缓存身份由解析结果影响，不同位置安装的同名包可能有各自实例。程序运行时删除缓存还可能造成新旧消费者并存，测试也更难解释。课程示例用两个 require 验证共享，真实系统需要说明实例隔离范围，不能把一次进程内观察推广为所有部署节点共享。

## 练习与验收

分别修改exports属性和module.exports整体，观察消费者；写工厂消除模块计数共享。验收能解释导出对象身份和缓存，不以“Node都是CommonJS”概括当前生态。

官方核验日2026-12-04。[参考](https://nodejs.org/api/modules.html) · [阶段](./index) · [路线](../index)。

[上一课：ESM：静态导入、实时绑定和模块边界](./30-ESM模块.md) · [下一课：循环依赖：链接关系与初始化顺序](./32-循环依赖与初始化.md)

