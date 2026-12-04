import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
const Page = { render: () => null }
let role = 'viewer'
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Page }, { path: '/admin', component: Page, meta: { admin: true } }, { path: '/forbidden', component: Page }] })
router.beforeEach(to => to.meta.admin && role !== 'admin' ? '/forbidden' : true)
await router.push('/admin')
assert.equal(router.currentRoute.value.path, '/forbidden')
role = 'admin'
await router.push('/admin')
assert.equal(router.currentRoute.value.path, '/admin')
console.log(router.currentRoute.value.path)
