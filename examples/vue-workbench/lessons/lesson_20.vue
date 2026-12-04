<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
const seconds = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => { timer = setInterval(() => seconds.value++, 1000) })
onUnmounted(() => { if (timer !== undefined) clearInterval(timer) })
</script>
<template><main><h2>组件运行 {{ seconds }} 秒</h2><p>父组件卸载本组件时会停止计时。</p></main></template>
