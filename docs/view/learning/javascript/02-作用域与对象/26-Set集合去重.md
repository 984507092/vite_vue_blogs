---
title: "Set：唯一值与集合运算"
description: "定义业务相等后去重与运算，区分成员集合、记录冲突和频率统计。"
track: javascript
stage: 02-作用域与对象
order: 26
date: 2026-12-04
sources:
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
---

# Set：唯一值与集合运算

用new Set去重数组很方便，但两个内容一样对象为什么没合并？Set管理唯一值，唯一规则基于值或对象身份，不是深度内容相等。前置是Map与原始值，本课讲集合语义和业务去重。

## 唯一与顺序

add增加值，has判断，delete删除，size计数；遍历保留插入顺序。重复添加已有值不产生新条目。对象按身份区分，NaN与负零等遵循集合比较规则，不能直接套===所有细节。

标签字符串去重适合Set，按用户id去重对象则先提取id或建立Map。大小写、空白和Unicode规范化是否等价由业务决定，不是Set自动处理。先规范化再去重，并保留需要的原始显示值。

## 完整实验

保存set.mjs，运行node set.mjs：

```js
console.log([...new Set(['js', 'js', 'ts'])]);
const first = { id: 'a' };
console.log(new Set([first, first, { id: 'a' }]).size);
const left = new Set(['a', 'b']);
const right = new Set(['b', 'c']);
const intersection = new Set([...left].filter(value => right.has(value)));
const union = new Set([...left, ...right]);
console.log([...intersection], [...union]);
const uniqueById = [...new Map([{ id: 'a', n: 1 }, { id: 'a', n: 2 }].map(item => [item.id, item])).values()];
console.log(uniqueById);
```

预期js/ts，大小二，交集b与并集a/b/c，最后保留后写入的a记录。按id保留第一还是最后应明确，不让Map覆盖偶然决定业务。

## 集合在实际系统

权限能力、已访问节点、订阅者和引用id集合都适合Set。图遍历用visited避免环，Promise去重和任务幂等则还需要状态与结果，不能仅靠一个进程内Set宣称跨重启幂等。

Set强引用对象，长期保存会影响垃圾回收。删除监听和释放缓存仍必要；WeakSet可表达不阻止回收的对象成员关系，但不可枚举，后面弱集合课解释。不要用WeakSet保存需要展示的用户列表。

## 运算与版本

一些运行环境提供新集合方法，使用前核对目标浏览器或Node版本；本例用基础组合保持清楚。大集合多次展开会分配内存，性能敏感时直接遍历并测量，不为了简短堆中间数组。

Set转JSON需显式转换，序列化后再恢复仍要校验元素类型。外部输入可能重复、过大或含对象，先限制数量和规范化，避免去重成为无上限内存消耗。

## 去重语义先定义

同一标签大小写是否相同、同一用户不同版本是否合并、重复记录保留哪条，都是业务规则。Set只按语言值比较，不能替你决定。先规范化键并保留原始展示信息，避免为了去重丢掉重要差异。

在图遍历中visited避免重复，不代表节点可无限增加；外部图仍需总量和深度预算。订阅集合按函数身份去重，新箭头依然多个监听，清理责任没有消失。

## 集合运算成本

交集遍历较小集合可降低工作量，但微优化前先测真实规模。多次展开创建中间数组占内存，必要时直接循环构造结果；保持正确空集语义比少一行代码重要。


## 唯一不等于幂等

Set记录已处理id可在进程内防重复，但重启丢失、并发跨进程和结果核对都未解决。重要写操作需要服务端持久幂等与事务，不能把前端去重当可靠投递。

不同版本同id是否相同、空白标签是否合并由业务决定。先生成规范键，保留原显示，测试冲突策略；语言集合比较不是通用深相等。


## 去重前先定义业务相等

Set 根据值相等规则去重，不读取对象的 id。两个内容相同的记录仍可占两个位置；若课程按 id 唯一，先提取标准化 id，再维护记录映射。字符串大小写、前后空白和 Unicode 规范化是否等价，也应由产品规则决定，不能全部自动合并。

去重会丢弃重复出现次数，如果业务需要统计频率，应使用 Map 累加而不是只保存 Set。集合方便表达是否属于某类，未必适合保留所有原始事件。练习让同一 id 出现不同标题，明确保留第一条、最后一条还是报告冲突，再验证顺序。

## 练习与验收

实现标签规范化去重和两个能力集合的交并差，测试空集、重复与大小写。验收能够解释对象内容相同不等于同一成员，且业务去重策略明确。

核验日2026-12-04。[官方参考](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set) · [阶段](./index) · [路线](../index)。

[上一课：Map：任意键、顺序与查询语义](./25-Map键值集合.md) · [下一课：WeakMap与WeakSet：弱引用与对象生命周期](./27-WeakMap与WeakSet.md)

