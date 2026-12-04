import { createApp, watch } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { createWorkbenchRouter, synchronizeAdminRoute } from './router'
import { useSessionStore } from './stores/session'
import './styles.css'

const pinia = createPinia()
const router = createWorkbenchRouter(pinia)
const session = useSessionStore(pinia)
watch(() => session.role, () => synchronizeAdminRoute(router, pinia), { immediate: true, flush: 'sync' })
createApp(App).use(pinia).use(router).mount('#app')
