<script setup lang="ts">
const environment = import.meta.env.MODE
const title: string = 'Vue 环境已连接'
</script>
<template><main><h1>{{ title }}</h1><p>当前模式：{{ environment }}</p></main></template>
