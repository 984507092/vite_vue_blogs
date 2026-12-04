import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouterHistory, Router } from 'vue-router'
import type { Pinia } from 'pinia'
import type { Permission } from './domain/permissions'
import { useSessionStore } from './stores/session'

declare module 'vue-router' { interface RouteMeta { title?: string; permission?: Permission } }

export function createWorkbenchRouter(pinia: Pinia, history: RouterHistory = createWebHashHistory()) {
  const router = createRouter({ history, routes: [
    { path: '/', name: 'dashboard', component: () => import('./views/DashboardView.vue'), meta: { title: '教学后台', permission: 'dashboard:view' } },
    { path: '/forms', name: 'forms', component: () => import('./views/FormBuilderView.vue'), meta: { title: '动态表单', permission: 'forms:view' } },
    { path: '/workflow', name: 'workflow', component: () => import('./views/WorkflowView.vue'), meta: { title: '工作流编辑', permission: 'workflow:view' } },
    { path: '/forbidden', name: 'forbidden', component: () => import('./views/ForbiddenView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/forbidden' },
  ] })
  router.beforeEach(to => {
    const permission = to.meta.permission
    return permission && !useSessionStore(pinia).allows(permission) ? { name: 'forbidden' } : true
  })
  return router
}

export function synchronizeAdminRoute(router: Router, pinia: Pinia) {
  const allowed = useSessionStore(pinia).allows('users:manage')
  if (allowed && !router.hasRoute('admin')) router.addRoute({ path: '/admin', name: 'admin', component: () => import('./views/AdminView.vue'), meta: { title: '用户与菜单', permission: 'users:manage' } })
  if (!allowed && router.hasRoute('admin')) router.removeRoute('admin')
  if (!allowed && router.currentRoute.value.name === 'admin') void router.replace('/forbidden')
}
