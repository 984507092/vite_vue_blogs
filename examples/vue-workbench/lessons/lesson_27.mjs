import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
const Page = { render: () => null }
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: Page }, { path: '/users/:id', name: 'user', component: Page }] })
await router.push({ name: 'user', params: { id: '42' }, query: { tab: 'profile' } })
await router.isReady()
assert.equal(router.currentRoute.value.params.id, '42')
assert.equal(router.currentRoute.value.query.tab, 'profile')
console.log(router.currentRoute.value.fullPath)
