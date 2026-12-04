<script setup lang="ts">
import { defineComponent, h } from 'vue'
const AsyncPanel = defineComponent({ async setup() { await new Promise(resolve => setTimeout(resolve, 30)); return () => h('p', '异步依赖已准备好') } })
</script>
<template><main><Suspense><AsyncPanel /><template #fallback><p>等待异步依赖</p></template></Suspense></main></template>
