<script setup lang="ts">
import { ref } from 'vue'
const title = ref('')
const items = ref<string[]>([])
function submit() { const value = title.value.trim(); if (!value) return; items.value.push(value); title.value = '' }
</script>
<template><main><form @submit.prevent="submit"><label>标题<input v-model="title" /></label><button type="submit">添加</button></form><ul><li v-for="(item, index) in items" :key="index">{{ item }}</li></ul></main></template>
