<script setup lang="ts">
import { computed, ref } from 'vue'
const rows = Array.from({ length: 10000 }, (_, index) => ({ id: index, title: '条目 ' + index }))
const top = ref(0)
const height = 320
const rowHeight = 32
const start = computed(() => Math.max(0, Math.floor(top.value / rowHeight) - 3))
const visible = computed(() => rows.slice(start.value, start.value + Math.ceil(height / rowHeight) + 6))
</script>
<template><section :style="{ height: height + 'px', overflow: 'auto' }" @scroll="top = ($event.target as HTMLElement).scrollTop"><div :style="{ height: rows.length * rowHeight + 'px', position: 'relative' }"><div :style="{ transform: 'translateY(' + start * rowHeight + 'px)' }"><div v-for="row in visible" :key="row.id" :style="{ height: rowHeight + 'px' }">{{ row.title }}</div></div></div></section></template>
