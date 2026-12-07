---
date: 2024-08-19
---

# vue3 如何监听子组件的生命周期

<MechanismDiagram id="vue-component-effect-resource-scope" title="组件、effect作用域与活动资源" />

**读图：** 左列是通常组件生命周期：setup 建立状态与同步创建的响应式副作用，挂载后取得DOM资源，最终卸载时停止组件管理的副作用并清理外部资源。右列是 KeepAlive 的额外分支：停用保留实例，不能当作卸载，轮询和订阅可能需要主动暂停；再次激活时恢复，但要避免重复登记。手动 effectScope、异步创建的 watcher及外部库监听不应无条件假定都由组件自动管理。

在 vue2 中监听子组件的生命周期有这么一个原发 `@hook:mounted` 用来监听子组件的生命周期，

但在 vue3 中就不支持这个了，在 vue3 中，我们可以通过 `@vue:mounted` 来监听子组件的生命周期，

```vue
<template>
<!-- vue2 -->
<!-- <HelloWorld @hook:mounted></HelloWorld> -->
<!-- vue3 -->
<HelloWorld @vue:mounted></HelloWorld>
</template>

<script setup lang='ts'>
import HelloWorld from "@/components/HelloWorld.vue"

const childMounted(){
  console.log('HelloWorld mounted')
}
</script>
```
