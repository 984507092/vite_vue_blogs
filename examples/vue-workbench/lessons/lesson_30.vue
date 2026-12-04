<script setup lang="ts">
import { defineAsyncComponent, h, ref } from 'vue'
const open = ref(false)
const LazyPanel = defineAsyncComponent({ loader: () => new Promise(resolve => setTimeout(() => resolve({ render: () => h('p', '异步组件已就绪') }), 50)), loadingComponent: { render: () => h('p', '加载中') }, errorComponent: { render: () => h('p', '加载失败') }, delay: 0, timeout: 2000 })
</script>
<template><main><button @click="open = true">打开</button><LazyPanel v-if="open" /></main></template>
