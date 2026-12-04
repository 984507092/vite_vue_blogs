<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
const Card = defineComponent({ props: { title: { type: String, required: true } }, setup(props) { return () => h('h2', props.title) } })
const title = ref('初始标题')
</script>
<template><main><Card :title="title" /><button @click="title = '父级更新'">修改父状态</button></main></template>
