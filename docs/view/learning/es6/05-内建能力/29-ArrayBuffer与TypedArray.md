---
title: ArrayBuffer、TypedArray 与 DataView
description: 结合完整实验、数据边界和验收学习ArrayBuffer、TypedArray 与 DataView。
---

# ArrayBuffer、TypedArray 与 DataView

<MechanismDiagram id="es6-binary-buffer-views" title="二进制：共享存储与有界协议视图" />

**读图：** buffer保存字节，视图选择起点、长度和解释方式；多个视图可观察同一存储，subarray通常共享而复制有独立字节。解析器先验证头和预算，再以视图自己的byteOffset读取字段。协议长度不可信，不能先按声明分配无限结果；共享内存的原子同步又是另一层。

## 字节存储和解释视图分离

ArrayBuffer 表示一段原始字节存储，TypedArray 以固定数值类型解释其中区域，DataView 允许按不同类型和明确字节序读写。它们不是三个独立自动复制的数组，同一个 buffer 上的多个视图可以共享数据。

```js
const buffer = new ArrayBuffer(4)
const bytes = new Uint8Array(buffer)
const view = new DataView(buffer)
view.setUint16(0, 0x1234, false)
console.log(bytes[0], bytes[1], view.getUint16(0, false))
bytes[1] = 0x56
console.log(view.getUint16(0, false).toString(16))
const copied = new Uint8Array(bytes)
copied[0] = 0
console.log(bytes[0], copied[0])
```

大端写入后首字节十八、次字节五十二，修改共享视图能改变 DataView 读取结果；从现有字节视图构造新 TypedArray 则会复制相应元素。subarray 通常返回共享范围，slice 创建副本，选择要依据是否允许共享修改。

## 字节序与边界

网络协议经常规定字节序，应显式传入，不能依赖机器本地习惯。读取超出视图范围会失败，解析请求头时先检查长度，再读字段。攻击者可声明一个巨大长度，解析器必须同时验证最大值与实际剩余字节，不只看字段类型是整数。

TypedArray 写入会按其数值类型转换或截断，例如 Uint8 的范围有限；它不是运行时业务校验器。把负数写入字节数组后得到某个转换值，不代表负库存合法。协议编码前要明确数值范围和单位。

## 与 Node Buffer 的关系

Buffer 是 Node 提供的二进制能力，与现代 TypedArray 体系相关，但不是 ES2015 标准自带的同名全局。Buffer 的 slice、subarray 等具体共享语义需按 Node 文档核对，不能拿普通数组经验推导。文本编码和网络分帧同样属于额外层次。

worker 间转移 ArrayBuffer 与共享内存是不同机制，相关 API 与 SharedArrayBuffer、Atomics 有各自后续标准和宿主支持。ES2015 的基础视图不自动让多线程写入安全，需要后续同步协议。

## 视图偏移和字节序是协议的一部分

视图有自己的起点和长度，同一 buffer 里的某个字节，在不同视图中可能有不同索引。用 `new Uint16Array(buffer, offset)` 时，偏移还必须满足对应元素对齐要求；DataView 则可以按字节位置读取，但仍要检查该次读取所需字节是否落在视图范围内。解析网络包不应把“底层 buffer 很大”误认为当前视图可越界访问。

```js
const buffer = new ArrayBuffer(4)
const bytes = new Uint8Array(buffer)
bytes.set([0x12, 0x34, 0x56, 0x78])
const view = new DataView(buffer, 1, 2)
console.log(view.getUint16(0, false).toString(16))
console.log(view.getUint16(0, true).toString(16))
const shared = bytes.subarray(1, 3)
shared[0] = 0xff
console.log(bytes[1])
try { view.getUint16(1) } catch (error) { console.log(error.name) }
```

运行 `node binary-views.mjs` 得到 `3456`、`5634`、二百五十五和 `RangeError`。同样两个字节，只改读取字节序就得到不同数值；共享子视图写入会影响原数组。最后一次读取从当前视图索引一开始，需要两字节，但只剩一个，所以即便底层 buffer 还有别的字节，也必须拒绝。

ES2015 已有 TypedArray 的 `slice`、`subarray` 和相关迭代能力，更早环境的部分 TypedArray 支持不能代表支持这版全部方法。做持久协议时还要显式规定版本、整数宽度、符号和长度预算，再建立编码与解码往返测试。视图只负责按规则解释数值，不能识别某个长度字段是否可信，也不会自动解码 UTF-8 文本。

还应区分普通无符号字节转换与夹紧转换：`Uint8Array` 对数值进行相应整数转换，超出范围的值可能绕回，`Uint8ClampedArray` 则夹紧到范围内并采用自己的舍入规则。二者都有合法用途，但都不能证明调用者输入满足业务要求。图像通道可能允许夹紧，协议长度和库存数量则通常应拒绝越界。先校验再编码，才能避免非法原值被转换成表面正常的字节后失去错误证据。

## 练习与验收

构造一个含版本、长度和数值的四字节协议，显式选择字节序，测试短包、越界和共享视图修改。验收画出 buffer 与视图关系，说明复制、共享、截断、字节序和输入校验的区别，不能只用“二进制数组”一个名称概括。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [项目源码](/learning/es6-lab.zip)

[上一课：数值扩展与精度](./28-数值扩展与精度.md) · [下一课：库存项目与模块](../06-项目实战/30-库存项目与模块.md)

