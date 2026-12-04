<script setup lang="ts">
import { ref } from 'vue'
const items = ref([{ id: 'a', title: '条目甲' }, { id: 'b', title: '条目乙' }])
function reverse() { items.value = [...items.value].reverse() }
</script>
<template><main><button @click="reverse">反转</button><div v-for="item in items" :key="item.id"><label>{{ item.title }}<input :placeholder="item.id" /></label></div></main></template>
