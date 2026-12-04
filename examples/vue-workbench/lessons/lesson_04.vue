<script setup lang="ts">
import { ref } from 'vue'
const name = ref('<strong>Alice</strong>')
const amount = ref(12.5)
const format = (value: number) => value.toFixed(2)
</script>
<template><main><label>名称<input v-model="name" /></label><p>你好，{{ name || '访客' }}</p><p>金额 {{ format(amount) }}</p></main></template>
