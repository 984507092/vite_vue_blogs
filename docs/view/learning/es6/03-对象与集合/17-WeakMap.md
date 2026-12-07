---
title: WeakMap 与对象关联状态
description: 从对象模型、可运行例子和工程边界理解WeakMap 与对象关联状态。
---

# WeakMap 与对象关联状态

<MechanismDiagram id="es6-collection-selection" title="集合选型：可枚举强集合与对象弱关联" />

**读图：** 上下两组是独立选择入口，上组需要枚举、计数或通用成员，选强引用集合；下组只给已知对象附加关联，不需要完整清单，才考虑弱集合。每组再按是否保存关联值分为 Map 类或 Set 类。箭头表达需求选择，不表示四个集合相互转换，也不表示弱集合会按固定时间自动清空。

## 弱键不会因为容器而被保留

ES2015 WeakMap 以对象为键，适合把元数据关联到外部对象，而不要求修改对象自身。只要没有其他强引用需要保留键，WeakMap 本身不会单独阻止它被回收。这个定义不意味着键立即消失，也不意味着你能观察准确回收时刻。

```js
const metadata = new WeakMap()
const element = { name: '示例节点' }
metadata.set(element, { visits: 1 })
console.log(metadata.has(element), metadata.get(element).visits)
metadata.get(element).visits += 1
console.log(metadata.get(element).visits)
try {
  metadata.set('plain-string', {})
} catch (error) {
  console.log(error.name)
}
```

示例使用对象键，字符串被拒绝。后续标准可能扩展某些可弱持有值的范围，但讲 ES2015 时以其对象键规则为基线，不把最新运行时能力误标为原始标准。代码不通过 GC 计时断言正确性，因为回收不受业务精确定时控制。

## 为什么没有 keys 和 size

若能枚举全部弱键，结果会暴露垃圾回收决定并让程序依赖不可预测时机。因此 WeakMap 不提供普通 Map 那样的完整遍历和 size。它不能替代需要列出所有会话、统计条数或导出缓存的 Map，选型必须看查询能力。

WeakMap 的值可以引用键，这种关系的回收语义比简单“有引用就永远活着”更细，但业务不应依赖特殊循环推理写资源清理。文件句柄、网络连接、定时器和订阅仍需显式关闭，GC 不替代正常生命周期管理。

## 私有数据与缓存

在 ES2015 类中，可以用模块内 WeakMap 保存实例私有状态，方法用 this 查找。这样外部不直接取得数据容器，但若方法把内部可变对象原样返回，封装仍然泄露。隐私来自容器可见范围和 API 设计，不是 WeakMap 名字有 weak 就自动安全。

记忆化计算也可将结果关联输入对象，但对象内容改变后旧结果可能失效。弱关联只解决保留问题，不解决缓存一致性；需要不可变输入、版本号或显式失效，不能把引用相同理解为内容永远相同。

## 在受控作用域里保存实例状态

WeakMap 用于封装时，需要让容器处于调用者拿不到的词法作用域，并且不泄露保存的内部对象。下面的闭包模拟模块私有变量：外部可以构造实例，却没有直接取得 `values` 的接口。示例保存数字，读取方法返回原始值，因而不会把可变对象暴露出去。

```js
const PrivateCounter = (() => {
  const values = new WeakMap()
  return class {
    constructor() { values.set(this, 0) }
    increment() {
      if (!values.has(this)) throw new TypeError('Invalid receiver')
      const next = values.get(this) + 1
      values.set(this, next)
      return next
    }
  }
})()
const counter = new PrivateCounter()
console.log(counter.increment(), Object.keys(counter))
try { counter.increment.call({}) } catch (error) { console.log(error.name) }
```

执行 `node weak-private.mjs` 得到 `1 []` 和 `TypeError`。状态不是实例的可枚举属性，也不接受任意对象冒充合法接收者。检查 `has` 很重要：仅用 `get` 后做加法，非法接收者可能悄悄得到 NaN，错误就会推迟到别处。实际计数还需按业务增加数值范围约束。

弱关联不能让缓存自动更新。例如将“输入对象通过校验”保存在 WeakMap 里，随后修改对象字段，身份未变但校验结论可能已经过期。需要冻结输入、保存版本或每次重验。选择 WeakMap 是在确定生命周期后解决关联状态保留问题，不能顺带假设内容不变或外部资源会及时释放。

## 练习与验收

实现对象校验缓存，给同一对象修改内容后观察旧结果，再加入版本字段修复。不要写“等待一百毫秒后 size 必须为零”的测试，因为 WeakMap 没有 size，GC 也无时限承诺。验收解释弱键、不可枚举、对象变更和资源释放的不同责任。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：Set](./16-Set.md) · [下一课：WeakSet](./18-WeakSet.md)

