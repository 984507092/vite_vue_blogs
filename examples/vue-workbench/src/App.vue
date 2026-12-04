<script setup lang="ts">
import { computed, onErrorCaptured, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from './stores/session'
import type { Role } from './domain/permissions'
const session = useSessionStore()
const router = useRouter()
const error = ref('')
const menu = computed(() => router.getRoutes().filter(route => route.meta.title && (!route.meta.permission || session.allows(route.meta.permission))))
onErrorCaptured(cause => { error.value = cause instanceof Error ? cause.message : '页面出现错误。'; return false })
function changeRole(event: Event) { session.setRole((event.target as HTMLSelectElement).value as Role) }
</script>

<template>
  <div class="workbench">
    <aside class="sidebar">
      <p class="eyebrow">Vue 3 · TypeScript</p><h1>学习工作台</h1>
      <label>模拟角色<select :value="session.role" @change="changeRole"><option value="viewer">只读访客</option><option value="editor">编辑者</option><option value="admin">管理员</option></select></label>
      <nav aria-label="主导航"><RouterLink v-for="item in menu" :key="item.path" :to="item.path">{{ item.meta.title }}</RouterLink></nav>
      <p class="notice">角色切换是本机教学模拟，不代表真实登录。服务端授权、审计和持久化需单独实现。</p>
    </aside>
    <main><p v-if="error" role="alert" class="error">{{ error }}</p><RouterView v-else /></main>
  </div>
</template>
