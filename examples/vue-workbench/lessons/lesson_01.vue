<script setup lang="ts">
import { ref } from 'vue'
const count = ref(0)
</script>
<template>
  <main><h1>第一个 Vue 组件</h1><p>点击 {{ count }} 次</p><button @click="count++">增加</button></main>
</template>
