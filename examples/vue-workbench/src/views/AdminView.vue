<script setup lang="ts">
import { ref } from 'vue'
const users = ref([{ id: 1, name: '演示管理员', role: 'admin' }, { id: 2, name: '演示编辑者', role: 'editor' }])
</script>
<template><header><h2>用户与菜单</h2><p>仅管理员动态路由可访问。列表是固定示例，无真实用户管理 API。</p></header><section class="panel"><table><thead><tr><th>用户</th><th>角色</th></tr></thead><tbody><tr v-for="user in users" :key="user.id"><td>{{ user.name }}</td><td>{{ user.role }}</td></tr></tbody></table><p>切回访客会移除此路由并离开当前页面。</p></section></template>
