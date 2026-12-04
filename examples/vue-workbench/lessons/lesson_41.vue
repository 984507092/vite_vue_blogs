<script setup lang="ts">
const mode = import.meta.env.MODE
const raw = import.meta.env.VITE_DEMO_ENABLED ?? 'false'
const enabled = raw === 'true'
const label = import.meta.env.VITE_PUBLIC_LABEL ?? '教学环境'
</script>
<template><main><h2>{{ label }}</h2><p>模式 {{ mode }}</p><p>开关 {{ enabled }}</p><p>这些值对浏览器可见，不得保存秘密。</p></main></template>
