<script setup lang="ts">
import { ref } from 'vue'
const name = ref('')
const age = ref('')
const error = ref('')
const result = ref('')
function submit() { const number = Number(age.value); if (!name.value.trim() || age.value.trim() === '' || !Number.isFinite(number) || number < 0) { error.value = '姓名必填，年龄需非负有限数字'; return } error.value = ''; result.value = JSON.stringify({ name: name.value.trim(), age: number }) }
</script>
<template><form novalidate @submit.prevent="submit"><label>姓名<input v-model="name" /></label><label>年龄<input v-model="age" inputmode="numeric" /></label><p v-if="error" role="alert">{{ error }}</p><button type="submit">验证预览</button><pre>{{ result }}</pre></form></template>
