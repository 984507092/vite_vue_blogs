<script setup lang="ts">
import { computed, ref } from 'vue'
const query = ref('')
const items = ref([{ id: 'a', title: '响应式' }, { id: 'b', title: '组件通信' }])
const filtered = computed(() => items.value.filter(item => item.title.includes(query.value.trim())))
</script>
<template><main><label>搜索<input v-model="query" /></label><ul v-if="filtered.length"><li v-for="item in filtered" :key="item.id">{{ item.title }}</li></ul><p v-else>没有匹配条目。</p></main></template>
