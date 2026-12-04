---
title: Symbol 与属性身份
description: 从对象模型、可运行例子和工程边界理解Symbol 与属性身份。
---

# Symbol 与属性身份

## 描述相同不代表身份相同

Symbol 创建唯一的原始值，可以用作对象属性键，减少普通字符串名称冲突。Symbol('id') 的描述用于调试，不是唯一性依据。Symbol.for 使用全局注册表按字符串复用，适合明确共享协议，但它也意味着同键调用者可以取得同一身份。

```js
const first = Symbol('id')
const second = Symbol('id')
const record = { title: '文章', [first]: 42 }
console.log(first === second)
console.log(Object.keys(record))
console.log(Reflect.ownKeys(record).length)
console.log(Symbol.for('course') === Symbol.for('course'))
console.log(record[first])
```

输出 false、只包含 title 的数组、二、true 和四十二。Object.keys 不包含 Symbol 键，Reflect.ownKeys 可以看到，因此 Symbol 不是安全私有属性。拿到对象的代码能枚举并读取，不能用它保存期待永不泄露的秘密。

## 众所周知的 Symbol

Symbol.iterator 定义默认同步迭代协议，Symbol.toStringTag 影响某些对象标签，其他内建 Symbol 让对象参与语言机制。它们不是随意命名约定，而是规范定义的入口。后续迭代器课会实现 Symbol.iterator，理解 for...of 如何调用。

符号键也影响复制与序列化。Object.assign 可复制符合条件的自有可枚举 Symbol 属性；JSON 默认不会把它们作为普通对象键输出。把对象直接 JSON 存档后再恢复，符号关联通常丢失，必须设计显式线上的字符串协议。

## 工程选择

库内部扩展点、事件通道与元数据可使用 Symbol 防止普通名称碰撞，但跨进程传输仍需可序列化标识。每次请求创建新 Symbol 作为 Map 键后不清理，仍会保留数据，唯一身份本身不等于弱引用或自动内存回收。

Symbol 无法简单当成字符串参与所有隐式拼接，显式 String(symbol) 可得到描述文本，但不能靠文本还原原身份。日志可以显示描述用于排查，业务判断应比较实际符号引用或明确注册表键。

## 名字、注册键与线上标识分别处理

符号描述、注册表键和 JSON 字段是三种不同东西。普通 `Symbol('trace')` 没有注册表键，`Symbol.for('trace')` 则可以用 `Symbol.keyFor` 得到共享的字符串。即便二者显示的描述相同，也不能相互替换。注册表适合协作双方主动共享一个协议名，却不适合存放应对其他代码保密的令牌。

```js
const local = Symbol('trace')
const shared = Symbol.for('trace')
const value = { visible: 1, [local]: 2, [shared]: 3 }
const copy = Object.assign({}, value)
console.log(Symbol.keyFor(local), Symbol.keyFor(shared))
console.log(Object.getOwnPropertySymbols(copy).length, copy[local])
console.log(JSON.stringify(value))
```

执行 `node symbol-boundary.mjs` 得到 `undefined trace`、`2 2` 和只包含 `visible` 的 JSON。这证明浅复制与 JSON 的字段集合不同：把内部 Symbol 附加在记录上，然后传给任意浅复制代码，它仍可能继续传播；相反，存盘后再恢复通常会丢失。日志描述相同也不等于业务标识一致。

设计扩展点时可以在模块里导出同一个 Symbol，让调用者通过导入获得协议身份；跨网络则定义稳定字符串字段，并明确解析版本。不要将 `String(symbol)` 结果当成可逆编码，因为多个不同符号能得到一样的文本。调试身份冲突应比较符号引用及注册方式，而不是仅打印描述。

众所周知 Symbol 也是公开协议，不只是避免重名。例如对象提供 `Symbol.iterator` 后，展开、解构和 `for...of` 都可能开始调用它；方法存在但返回错误形状，消费方会抛出类型错误。协议名正确不代表协议实现正确，仍需验证方法可调用、返回迭代器、每次 `next` 返回结果对象。对外导出符号扩展点时，应把参数、返回值、生命周期与异常行为一起写进契约，而不是只交给调用者一个无法猜测含义的唯一键。

## 练习与验收

创建两个描述相同的 Symbol，分别作为字段并测试枚举、赋值复制和 JSON。再实现一个 Symbol.iterator 返回有限序列。验收说明唯一性、注册表共享、隐藏枚举和隐私保护是不同概念，避免把“普通 keys 看不到”误称安全封装。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：extends与super](./13-extends与super.md) · [下一课：Map](./15-Map.md)

