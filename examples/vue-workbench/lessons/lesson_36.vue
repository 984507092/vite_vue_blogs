<script setup lang="ts">
import type { Directive } from 'vue'
const vFocus: Directive<HTMLInputElement, boolean> = { mounted(element, binding) { if (binding.value) element.focus() } }
</script>
<template><main><label>首次焦点<input v-focus="true" /></label><p>更新不会反复抢焦点。</p></main></template>
