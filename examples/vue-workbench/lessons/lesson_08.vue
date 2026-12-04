<script setup lang="ts">
import { ref } from 'vue'
const visible = ref(true)
</script>
<template><main><button @click="visible = !visible">切换显示</button><section v-show="visible"><label>会保留的输入<input placeholder="输入后隐藏再显示" /></label></section><p>区域 {{ visible ? '可见' : '隐藏但未卸载' }}</p></main></template>
