<script setup lang="ts">
import { ref } from 'vue'
const locked = ref(false)
const count = ref(0)
</script>
<template><main><label><input v-model="locked" type="checkbox" />锁定</label><button :disabled="locked" :title="locked ? '已锁定' : '可点击'" :class="{ locked }" @click="count++">计数 {{ count }}</button></main></template>
<style scoped>.locked { opacity: .5; }</style>
