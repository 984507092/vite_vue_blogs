<script setup lang="ts">
import { computed, ref } from 'vue'
const count = ref(0)
const label = computed(() => '本实例：' + count.value)
</script>
<template><section class="card"><h2>{{ label }}</h2><button @click="count++">增加</button></section></template>
<style scoped>.card { padding: 16px; border: 1px solid #bcc; }</style>
