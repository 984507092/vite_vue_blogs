<script setup lang="ts">
import { ref } from 'vue'
const open = ref(false)
</script>
<template><main><button @click="open = true">显示浮层机制</button><Teleport to="body"><section v-if="open" class="overlay" role="region" aria-label="教学浮层"><p>此区域在 body 下，仍读同一个 open。</p><button @click="open = false">关闭</button></section></Teleport></main></template>
<style scoped>.overlay { position: fixed; inset: 20% 15%; padding: 24px; background: white; border: 2px solid #456; z-index: 100; }</style>
