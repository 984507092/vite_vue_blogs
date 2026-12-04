<script setup lang="ts">
import { ref, watch } from 'vue'
const query = ref('Vue')
const result = ref('')
const pending = ref(false)
watch(query, (value, _, onCleanup) => { let active = true; pending.value = true; const timer = setTimeout(() => { if (active) { result.value = '结果：' + value; pending.value = false } }, 100); onCleanup(() => { active = false; clearTimeout(timer) }) }, { immediate: true })
</script>
<template><main><label>查询<input v-model="query" /></label><p v-if="pending">加载中</p><p>{{ result }}</p></main></template>
