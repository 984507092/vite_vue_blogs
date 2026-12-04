<script setup lang="ts">
import { ref } from 'vue'
const open = ref(false)
</script>
<template><main><button @click="open = !open">{{ open ? '关闭' : '打开' }}</button><section v-if="open"><label>临时输入<input placeholder="关闭后节点销毁" /></label></section><p v-else>尚未打开编辑区。</p></main></template>
