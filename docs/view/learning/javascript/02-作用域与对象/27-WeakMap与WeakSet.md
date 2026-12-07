---
title: "WeakMap与WeakSet：弱引用与对象生命周期"
description: "用弱集合关联对象元数据，理解不可枚举、可达性和确定性资源释放的区别。"
track: javascript
stage: 02-作用域与对象
order: 27
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap
---

# WeakMap与WeakSet：弱引用与对象生命周期

<MechanismDiagram id="javascript-gc-retaining-paths" title="垃圾回收看可达路径" />

**读图：** 实线表示仍存在的强引用路径：长期对象、事件监听器或计时任务可能经闭包保留业务对象与脱离文档的节点。清理时要切断实际保留路径，而不是只把某个局部变量置空。右侧对比弱关联：WeakMap 不因其键关联本身强行保留键，但其他强引用仍会保留对象。只有全部有效强保留路径消失后对象才可能回收，图中不承诺回收时机或立即降低进程内存。

<MechanismDiagram id="es6-collection-selection" title="集合选型：可枚举强集合与对象弱关联" />

**读图：** 上下两组是独立选择入口，上组需要枚举、计数或通用成员，选强引用集合；下组只给已知对象附加关联，不需要完整清单，才考虑弱集合。每组再按是否保存关联值分为 Map 类或 Set 类。箭头表达需求选择，不表示四个集合相互转换，也不表示弱集合会按固定时间自动清空。

给DOM节点或对象附加私有元数据，希望对象不用后自然可回收，Map却一直持有它。这是弱集合适合的场景。前置是对象身份与Map；本课不把weak误解成自动定时清缓存或可观察垃圾回收。

## 弱的含义

WeakMap键必须符合规范允许的弱键类型，课程通常使用对象；键的存在不阻止其被垃圾回收。WeakSet同理表达对象成员关系。它们不可枚举、没有可依赖的size，因为回收时机不可预测，枚举会暴露这种非确定性。

值仍可持有其他对象，整个引用图要理解；弱键不意味着集合里的所有数据都立即消失。只要对象还有强引用，就仍可访问对应元数据。不能用WeakMap实现需要列出所有项、按容量淘汰或持久化的业务缓存。

## 完整实验

保存weak.mjs，运行node weak.mjs：

```js
const metadata = new WeakMap();
const visited = new WeakSet();
const note = { title: 'JS' };
metadata.set(note, { reads: 0 });
function read(object) {
  const info = metadata.get(object);
  if (!info) throw new Error('未登记');
  info.reads += 1;
  visited.add(object);
  return object.title;
}
console.log(read(note), metadata.get(note).reads, visited.has(note));
console.log(typeof metadata.keys, metadata.size);
```

预期JS、一、true，keys与size不可用。例子不测试“几毫秒后被回收”，因为语言不保证时机；即使手动触发GC的开发选项也不能作为业务正确性条件。

## 实际应用

框架可用WeakMap从原始对象映射代理，依赖表用对象作为键；DOM工具可关联测量信息而不改节点属性。深拷贝中seen用WeakMap保存原到副本，也方便表达对象键，但函数执行期间原对象本来仍可达，不能把它当性能魔法。

私有元数据可以藏在模块级WeakMap，不暴露普通属性；但拿到模块函数的代码仍可调用，弱集合不是权限系统。类私有字段提供另一种机制，选择依对象归属与跨实例扩展需求。

## 与GC和缓存区别

Map强引用适合明确缓存生命周期，可枚举和淘汰；WeakMap适合元数据随对象生命周期，不提供按时间清理。FinalizationRegistry也不应承担必要资源释放，回收回调可能很晚或不发生。网络连接、监听和定时器要显式清理。

WeakRef更低层且非确定，初学者不必为了“避免泄漏”到处使用。泄漏通常来自仍可达引用，例如全局数组、监听闭包和无限缓存；先找到所有权与释放点，比换弱引用更有效。

## 不能观察的回收

弱集合不提供枚举正是因为回收时机不应成为稳定业务可见状态。测试get/has/delete等确定行为，不轮询等待对象消失。FinalizationRegistry可辅助诊断，但不能保证释放连接或提交事务，必要动作显式执行。

弱引用不消除所有强引用路径。闭包、调试器、缓存和DOM监听仍可能保留对象，换WeakMap后内存不降要继续找根路径。内存工具看保留链，比凭感觉设null更可靠。

## 类型边界

当前规范对某些Symbol弱键支持有演进，兼容目标环境时最稳妥教学使用对象键。库应声明版本与支持类型，不把一台机器成功推广所有浏览器。


## 元数据与所有者

对象作为弱键适合插件附加状态，不改变对象形状也不强行延长生命周期。若值反向引用其他资源，仍需显式清理；弱集合不是自动关闭文件和连接的机制。

测试不等待GC消失，使用确定get/has/delete与资源数量验证。回收行为可用工具观察但不作为业务条件，最终回调不保证及时甚至发生。


## 练习与验收

设计一个对象访问计数元数据工具，对两个对象分别计数；说明为何不能用WeakMap做可列出的笔记仓库。验收测试可观察get/has/delete行为，不写依赖GC时机的脆弱断言。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap) · [阶段](./index) · [路线](../index)。

[上一课：Set：唯一值与集合运算](./26-Set集合去重.md) · [下一课：迭代器：Iterable与逐步消费](./28-迭代器协议.md)

