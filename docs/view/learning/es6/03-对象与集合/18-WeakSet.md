---
title: WeakSet 与对象标记
description: 从对象模型、可运行例子和工程边界理解WeakSet 与对象标记。
---

# WeakSet 与对象标记

<MechanismDiagram id="es6-collection-selection" title="集合选型：可枚举强集合与对象弱关联" />

**读图：** 上下两组是独立选择入口，上组需要枚举、计数或通用成员，选强引用集合；下组只给已知对象附加关联，不需要完整清单，才考虑弱集合。每组再按是否保存关联值分为 Map 类或 Set 类。箭头表达需求选择，不表示四个集合相互转换，也不表示弱集合会按固定时间自动清空。

## 只回答某个对象是否被标记

WeakSet 保存弱持有的对象成员，适合给对象附加已处理标记，而不需要保存值。它提供 add、has、delete，但没有完整遍历与 size。相同结构新对象不是同一个成员，和 Set 一样依赖身份。

```js
const processed = new WeakSet()
function visit(object) {
  if (typeof object !== 'object' || object === null) throw new TypeError('需要对象')
  if (processed.has(object)) return 'already'
  processed.add(object)
  return 'first'
}
const task = { id: 1 }
console.log(visit(task), visit(task), visit({ id: 1 }))
```

输出 first、already、first。这个实验标记具体对象实例，不代表 taskId 只执行一次。如果对象从 JSON 恢复，会产生新身份，WeakSet 不能提供跨请求、跨进程或重启后的业务幂等性。需要可靠去重时保存稳定操作 ID 与结果。

## 图遍历与循环

递归处理对象图时，可以使用 WeakSet 标记当前访问对象防止循环。但要区分“当前递归路径”和“全部已经见过”：共享子对象在两个位置出现，不一定是循环。如果只要看到第二次就报循环，会错误拒绝合法共享引用。针对序列化与遍历需求选择适当集合生命周期。

普通局部 Set 也能做 visited，而且可统计与调试。WeakSet 适合不需要枚举又可能长期关联的场景，不应因为 weak 看起来更高级就一律替换。短期函数执行结束后，局部 Set 本身也可回收。

## 不保证及时清理外部资源

对象不再强引用后，回收时机仍不确定。依赖 WeakSet 发现对象消失再释放数据库锁不可行。锁、连接、监听器与定时器需要明确释放协议，语言弱集合只影响内存保留关系。

WeakSet 不适合用户列表、已完成任务报表和缓存容量限制，因为无法枚举计数。多实例服务各有自己的容器，对同一个业务 ID 也可能有不同标记。选择时先写清要回答的问题，再挑数据结构。

## 用路径集合区分共享与循环

真正的循环意味着从当前对象沿子关系能够回到当前递归路径上的祖先。两个字段指向同一对象，只代表共享；只要该对象不在当前路径中，就不应被误判为环。路径集合应在进入节点时加入，离开时删除，删除动作放进 `finally`，即使递归中抛错也保持局部状态一致。

```js
function assertAcyclic(root) {
  const active = new WeakSet()
  function visit(value) {
    if (value === null || typeof value !== 'object') return
    if (active.has(value)) throw new Error('cycle')
    active.add(value)
    try {
      for (const key of Object.keys(value)) visit(value[key])
    } finally { active.delete(value) }
  }
  visit(root)
  return true
}
const shared = { count: 1 }
console.log(assertAcyclic({ left: shared, right: shared }))
const cyclic = {}
cyclic.self = cyclic
try { assertAcyclic(cyclic) } catch (error) { console.log(error.message) }
```

执行 `node weak-path.mjs` 输出 `true` 和 `cycle`。若删除 `finally` 内的清理，第二次遇到共享对象也会被拒绝，算法就变成全局去重。这是两种需求，不是哪一种容器更高级。本例只检查自有可枚举字符串属性构成的受控对象图，不声称覆盖 Map 内部条目、Symbol 或任意 getter。

图很深时递归还可能超过调用栈，图很大时也需要节点预算。弱集合只处理成员的持有关系，不限制算法成本；用于外部输入时，遍历深度、访问范围与副作用都应纳入接口契约。

处理标记还必须考虑失败时机：先把对象加入 `processed`，随后业务处理抛错，再次重试就可能被误判为已完成。应先定义集合表示“正在处理”还是“成功处理过”，失败时是否删除、并发调用如何等待，再实现标记顺序。WeakSet 只有成员信息，不能保存处理结果或等待中的 Promise；需要这些信息时应选 Map 或 WeakMap。容器的弱持有语义并不能替你完成业务状态机。

## 练习与验收

实现一个受控对象图遍历，分别测试真正环、自共享子对象和全新同结构对象，定义你希望去重还是检测路径环。验收说明对象身份、业务身份、弱持有与可靠幂等的差别，不使用定时 GC 现象作 correctness 断言。

[本阶段目录](./index.md) · [ES6 完整路线](../index.md) · [ECMAScript 2015 规范](https://262.ecma-international.org/6.0/)

[上一课：WeakMap](./17-WeakMap.md) · [下一课：迭代器协议](../04-迭代与模块/19-迭代器协议.md)

