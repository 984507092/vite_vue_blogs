<script setup lang="ts">
const props = withDefaults(defineProps<{ title?: string; count?: number; mode?: 'view' | 'edit' }>(), { title: '教学卡片', count: 0, mode: 'view' })
</script>
<template><section><h2>{{ props.title }}</h2><p>{{ props.count }} · {{ props.mode }}</p></section></template>
