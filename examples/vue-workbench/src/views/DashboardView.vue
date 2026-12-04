<script setup lang="ts">
import { useSessionStore } from '../stores/session'
const session = useSessionStore()
const metrics = [{ title: '课程模块', value: 3, percent: 100 }, { title: '表单字段类型', value: 3, percent: 60 }, { title: '演示流程节点', value: 5, percent: 80 }]
</script>
<template>
  <header><p class="eyebrow">项目一</p><h2>教学后台与权限</h2><p>当前角色：{{ session.role }}。菜单与操作按钮使用同一权限函数，管理员路由动态注册。</p></header>
  <section class="cards"><article v-for="metric in metrics" :key="metric.title" class="panel"><h3>{{ metric.title }}</h3><strong class="metric">{{ metric.value }}</strong><progress :value="metric.percent" max="100">{{ metric.percent }}%</progress><p>固定教学数据，不是生产监控。</p></article></section>
  <section class="panel"><h3>本次可用权限</h3><ul><li v-for="permission in session.permissions" :key="permission">{{ permission }}</li></ul><p>前端隐藏菜单改善体验，真实 API 必须再次授权。切换角色不产生任何外部业务操作。</p></section>
</template>
