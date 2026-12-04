<script setup lang="ts">
import { ref } from 'vue'
const name = ref('')
const accepted = ref(false)
const team = ref('')
const result = ref('')
function submit() { result.value = JSON.stringify({ name: name.value.trim(), accepted: accepted.value, team: team.value }) }
</script>
<template><main><form @submit.prevent="submit"><label>姓名<input v-model.trim="name" /></label><label>团队<select v-model="team"><option value="">请选择</option><option value="dev">研发</option></select></label><label><input v-model="accepted" type="checkbox" />确认信息</label><button type="submit">预览</button></form><pre>{{ result }}</pre></main></template>
