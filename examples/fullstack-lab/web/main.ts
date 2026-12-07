import { createApp, ref, onUnmounted } from 'vue'
import './style.css'

type Task = { id: string; title: string; body: string; status: 'todo' | 'done'; version: number }
type Job = { id: string; status: 'pending' | 'done'; output: string | null }

createApp({
  setup() {
    const token = ref(''), title = ref(''), body = ref(''), query = ref('')
    const tasks = ref<Task[]>([]), results = ref<Task[]>([]), jobs = ref<Job[]>([])
    const message = ref('填写 .env 对应的教学 Token，再读取任务。Token 仅保存在当前页面内存。')
    const busy = ref(false)
    let retryKey: string | undefined
    let previousPayload = ''
    let controller = new AbortController()
    async function api(path: string, init: RequestInit = {}) {
      const response = await fetch(`/api${path}`, { ...init, signal: controller.signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${token.value}`, ...init.headers } })
      const result = await response.json()
      if (!response.ok) throw new Error(`${response.status}: ${result.error}（${result.requestId ?? '无请求号'}）`)
      return result
    }
    async function action(run: () => Promise<void>) {
      if (busy.value) return
      busy.value = true
      try { await run(); message.value = '操作成功' } catch (error) { message.value = String(error) } finally { busy.value = false }
    }
    async function refresh() { tasks.value = (await api('/tasks')).tasks }
    function load() { return action(refresh) }
    function create() { return action(async () => {
      const payload = JSON.stringify({ title: title.value, body: body.value })
      if (payload !== previousPayload || !retryKey) { retryKey = crypto.randomUUID(); previousPayload = payload }
      const result = await api('/tasks', { method: 'POST', body: payload, headers: { 'idempotency-key': retryKey } })
      if (!jobs.value.some(job => job.id === result.job.id)) jobs.value.push(result.job)
      retryKey = undefined; title.value = ''; body.value = ''
      await refresh()
    }) }
    function toggle(task: Task) { return action(async () => {
      await api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: task.status === 'done' ? 'todo' : 'done', version: task.version }) })
      await refresh()
    }) }
    function search() { return action(async () => { results.value = (await api(`/search?q=${encodeURIComponent(query.value)}`)).tasks }) }
    function poll() { return action(async () => {
      jobs.value = await Promise.all(jobs.value.map(async job => (await api(`/jobs/${job.id}`)).job))
    }) }
    function changeIdentity() {
      controller.abort(); controller = new AbortController()
      tasks.value = []; results.value = []; jobs.value = []; retryKey = undefined; previousPayload = ''
      message.value = '身份已更换，请重新读取任务。'
    }
    onUnmounted(() => controller.abort())
    return { token, title, body, query, tasks, results, jobs, message, busy, load, create, toggle, search, poll, changeIdentity }
  },
  template: `
    <main>
      <header><p>从请求到事务，再到异步结果</p><h1>WorkspaceHub 全栈实验</h1></header>
      <section aria-labelledby="identity-title"><h2 id="identity-title">教学身份</h2>
        <label for="token">Token</label><input id="token" type="password" v-model="token" @input="changeIdentity" autocomplete="off" :disabled="busy">
        <button @click="load" :disabled="busy || !token">读取我的任务</button>
      </section>
      <p role="status" aria-live="polite">{{ message }}</p>
      <section aria-labelledby="create-title"><h2 id="create-title">创建任务和知识笔记</h2>
        <form @submit.prevent="create"><label for="title">标题</label><input id="title" v-model="title" maxlength="120" required :disabled="busy">
          <label for="body">笔记正文</label><textarea id="body" v-model="body" maxlength="10000" rows="5" :disabled="busy"></textarea>
          <button :disabled="busy || !token">创建并排队导出</button>
        </form>
      </section>
      <section aria-labelledby="list-title"><h2 id="list-title">我的任务</h2><p v-if="!tasks.length">当前没有任务。</p>
        <article v-for="task in tasks" :key="task.id"><h3>{{ task.title }}</h3><p class="body">{{ task.body }}</p><p>{{ task.status }} · 版本 {{ task.version }}</p>
          <button @click="toggle(task)" :disabled="busy">{{ task.status === 'done' ? '重新打开' : '标记完成' }}</button>
        </article>
      </section>
      <section aria-labelledby="search-title"><h2 id="search-title">关键词检索基线</h2><form @submit.prevent="search"><label for="query">关键词</label><input id="query" v-model="query" maxlength="200"><button :disabled="busy || !token">查找</button></form>
        <ul><li v-for="task in results" :key="task.id">{{ task.title }}</li></ul>
      </section>
      <section aria-labelledby="jobs-title"><h2 id="jobs-title">异步导出</h2><button @click="poll" :disabled="busy || !jobs.length">刷新任务状态</button>
        <article v-for="job in jobs" :key="job.id"><p>{{ job.id }} · {{ job.status }}</p><pre v-if="job.output">{{ job.output }}</pre></article>
      </section>
    </main>`
}).mount('#app')
