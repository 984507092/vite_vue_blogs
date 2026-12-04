<script setup lang="ts">
import { ref } from 'vue'
const theme = ref<'light' | 'dark'>('light')
</script>
<template><section class="theme" :data-theme="theme"><h2>语义主题</h2><p>颜色由用途 token 决定。</p><button @click="theme = theme === 'light' ? 'dark' : 'light'">切换主题</button></section></template>
<style scoped>
.theme { --surface: #fff; --text: #172c44; --border: #587194; padding: 24px; background: var(--surface); color: var(--text); border: 1px solid var(--border); }
[data-theme="dark"] { --surface: #172c44; --text: #f4f7fb; --border: #a4b8d2; }
button { background: transparent; color: inherit; padding: 10px; border: 1px solid var(--border); }
button:focus-visible { outline: 3px solid #df8c25; outline-offset: 3px; }
</style>
