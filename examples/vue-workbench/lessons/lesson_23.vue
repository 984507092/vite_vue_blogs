<script setup lang="ts">
import { defineComponent, h } from 'vue'
const Card = defineComponent({ setup(_, { slots }) { return () => h('section', [h('header', slots.title?.() ?? '默认标题'), h('div', slots.default?.({ status: 'ready' }))]) } })
const owner = 'Alice'
</script>
<template><Card><template #title><h2>{{ owner }} 的卡片</h2></template><template #default="{ status }"><p>子组件状态：{{ status }}</p></template></Card></template>
