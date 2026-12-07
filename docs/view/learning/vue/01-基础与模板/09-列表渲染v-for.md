---
title: "v-for：集合渲染与数据变换"
description: "用稳定数据渲染列表，区分过滤、排序与原数组修改。"
track: vue
stage: "01-基础与模板"
order: 9
date: 2026-12-04
sources:
  - https://vuejs.org/guide/essentials/list.html
  - https://vuejs.org/guide/essentials/computed.html
---

# v-for：集合渲染与数据变换

<MechanismDiagram id="vue-keyed-diff-identity-movement" title="Vue keyed diff：复用身份与移动节点" />

**读图：** 从新旧子列表比较开始，算法先处理可直接对齐的前后区域，再在剩余区域按 key 与类型寻找可复用节点；缺失旧身份需要卸载，新身份需要挂载。对于已匹配的中间区域，Vue 的 keyed children 实现可用旧索引序列和最长递增子序列减少移动。图展示机制步骤，不把它当成任意输入的复杂度或最少DOM操作保证。重复 key、索引充当身份或不稳定类型会破坏你希望保留的组件状态。

## 目标与前置

用稳定数据渲染列表，区分过滤、排序与原数组修改。

前置：[8 v-show：保留节点与显示成本](08-显示控制v-show.md)；能读 JavaScript 对象、数组与函数。

## 列表从数据投影而来

v-for 遍历数组、对象或整数范围，别名代表当前项。数组项有业务身份，显示顺序可以变化，所以应保存稳定 ID。模板只描述当前集合，不在渲染中修改集合。过滤和排序用 computed 得到派生列表，避免每次手工维护第二份状态造成不同步。

数组 sort、reverse、splice 会修改原数组，filter、map 返回新数组。Vue 能追踪响应式数组变更，但是否允许改变原顺序属于业务设计。如果只是显示排序，用复制后 sort，保留源数据；对子组件收到的 props 数组尤其不要就地排序，避免影响父状态。响应式能更新不代表所有权正确。

列表空态应基于真实数据状态。请求未完成的空数组不应马上显示没有结果，先区分 loading。数量和总计从同一源推导，别在添加删除时分别加减多个计数。大列表还需分页或虚拟化，v-for 本身不会自动限制 DOM 数量。

## 作用域与组件边界

循环内可访问外部模板变量，插槽又有自己的作用域，命名应清楚。不要在同元素同时放难读的 v-if，用 computed 过滤，或 template 分组。组件列表每项显式传 props 和 key，事件带 ID，避免删除时按过滤后下标操作原数组。

显示用户输入用文本插值，不用 v-html；长名称和缺字段要有布局与空值策略。列表测试应包含零项、一项、同名不同 ID、插入、删除和重排，不能只看三条固定数据。

## 机制与设计

### 派生集合

筛选条件是状态，筛选结果是计算值。computed 缓存基于依赖，避免把过滤结果再用 watch 写回源数组形成循环。

### 数据身份

ID 随业务对象保存，排序不改变身份。数组下标只是当前位置，涉及输入状态与动画时尤其不能当稳定身份。

## 完整最小示例

按搜索词筛选学习条目，添加保留独立 ID。

保存为示例项目 src/App.vue，可独立替换运行；使用组件通信时示例提供同文件父子组件，避免依赖省略文件。课程实验也在 examples/vue-workbench/lessons/lesson_09.vue，可用项目 npm run check:lessons 编译核对。

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
const query = ref('')
const items = ref([{ id: 'a', title: '响应式' }, { id: 'b', title: '组件通信' }])
const filtered = computed(() => items.value.filter(item => item.title.includes(query.value.trim())))
</script>
<template><main><label>搜索<input v-model="query" /></label><ul v-if="filtered.length"><li v-for="item in filtered" :key="item.id">{{ item.title }}</li></ul><p v-else>没有匹配条目。</p></main></template>
```

### 输入与可观察结果

输入响应可筛出响应式，未知词显示无匹配；源数组不被筛选修改。

query 与 items 是两份必要状态，filtered 是派生值。删除若按 ID 操作，就不会因筛选结果下标改变误删。

## 常见故障与边界

在 computed 中就地 sort 会改源数据，props 数组变更会影响父级。过滤后下标不是源下标，空数组也不总代表加载完成。

排错先读终端、类型诊断与浏览器控制台，确定发生在模板编译、响应式、通信、路由还是网络层。保存最小复现，核对实际输入与当前状态，不用重复刷新或关闭严格检查掩盖问题。框架警告是定位线索，不能因为画面能用就忽略。

## 练习与验收

添加完成筛选和按标题排序，保持源顺序。测试同名不同 ID、零项和删除，确保数量从源或当前视图明确计算。

验收记录正常输入、边界输入、实际结果和原因。模板编译说明语法可处理，类型检查说明静态约束满足，测试说明被断言行为；都不能替代浏览器键盘、窄屏、请求失败和真实业务验收。仅标记实际运行的检查。

## 参考与继续学习

- [官方参考 1](https://vuejs.org/guide/essentials/list.html)
- [官方参考 2](https://vuejs.org/guide/essentials/computed.html)

核对日期 2026-12-04。项目依赖固定版本，内部原理实验是最小教学模型，不冒充全量源码。旧笔记可作补充，当前课程以公共 API 和对应版本说明为准。

上一课：[8 v-show：保留节点与显示成本](08-显示控制v-show.md)

下一课：[10 key：节点身份与状态复用](10-列表身份key.md)

[阶段目录](./index.md) · [Vue 总路线](../index.md)
