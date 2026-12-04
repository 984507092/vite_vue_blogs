<script setup lang="ts">
import { ref } from 'vue'
const dark = ref(false)
</script>
<template><section class="card" :class="{ dark }"><h2>局部主题</h2><button @click="dark = !dark">切换</button></section></template>
<style scoped>
.card { --surface: #fff; --ink: #18314d; background: var(--surface); color: var(--ink); padding: 24px; }
.dark { --surface: #18314d; --ink: #fff; }
button { color: inherit; background: transparent; padding: 10px; border: 1px solid currentColor; }
button:focus-visible { outline: 3px solid #dc8a2d; outline-offset: 3px; }
</style>
