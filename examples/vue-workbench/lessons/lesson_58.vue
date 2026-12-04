<script setup lang="ts">
const props = withDefaults(defineProps<{ loading?: boolean; label?: string }>(), { loading: false, label: '执行' })
const emit = defineEmits<{ action: [] }>()
function act() { if (!props.loading) emit('action') }
</script>
<template><button type="button" :disabled="props.loading" :aria-busy="props.loading" @click="act"><slot>{{ props.loading ? '处理中' : props.label }}</slot></button></template>
<style scoped>button { padding: 10px 16px; } button:focus-visible { outline: 3px solid #c70; }</style>
