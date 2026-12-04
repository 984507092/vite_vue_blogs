<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
function counter(name: string) { return defineComponent({ name, setup() { const count = ref(0); return () => h('button', { onClick: () => count.value++ }, name + ': ' + count.value) } }) }
const First = counter('FirstCounter')
const Second = counter('SecondCounter')
const first = ref(true)
</script>
<template><main><button @click="first = !first">切换</button><KeepAlive :max="2"><component :is="first ? First : Second" /></KeepAlive></main></template>
