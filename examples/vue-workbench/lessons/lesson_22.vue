<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
const Choice = defineComponent({ emits: { choose: (id: string) => typeof id === 'string' }, setup(_, { emit }) { return () => h('button', { onClick: () => emit('choose', 'item-a') }, '选择条目') } })
const selected = ref('')
</script>
<template><main><Choice @choose="selected = $event" /><p>选择：{{ selected || '无' }}</p></main></template>
