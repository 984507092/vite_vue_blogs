<script setup lang="ts">
import { ref } from 'vue'
const emit = defineEmits<{ select: [id: string]; cancel: [] }>()
const last = ref('')
function choose() { emit('select', 'item-a'); last.value = '已发出选择意图，是否接受由父决定' }
</script>
<template><main><button @click="choose">选择</button><button @click="emit('cancel')">取消</button><p>{{ last }}</p></main></template>
