import { loadMicroApp } from 'qiankun'
import { acceptFrameMessage, createTaskStore } from '@eng/domain'
import '@eng/domain/register'
import './style.css'

const root = document.querySelector('#app')
root.innerHTML = `<main><h1>工程化工作台</h1><p>真实 workspace 共享包、iframe 与 qiankun 生命周期练习。仅本机教学，无账号与持久化。</p>
<section><h2>共享包任务</h2><form id="task-form"><label>标题 <input id="task-title" maxlength="80" required></label><button>新增任务</button></form><p id="task-error" role="alert"></p><ul id="tasks"></ul><button id="report">延迟加载报告</button><p id="report-result" aria-live="polite"></p></section>
<section><h2>qiankun 子应用</h2><button id="mount-child">挂载子应用</button><button id="unmount-child">卸载子应用</button><label>子应用标题 <input id="child-title" value="来自主应用"></label><button id="update-child">更新标题</button><p id="micro-status" aria-live="polite">未挂载</p><div id="micro-root"></div></section>
<section><h2>跨端口 iframe</h2><button id="load-frame">加载 iframe</button><button id="remove-frame">移除 iframe</button><label>消息 <input id="frame-title" value="通过消息更新"></label><button id="send-frame">发送标题</button><p id="frame-status" aria-live="polite">未加载</p><div id="frame-root"></div></section>
<section><h2>服务渲染与静态生成</h2><a href="/ssr">请求时 SSR</a> · <a href="/ssg/intro.html">构建时 SSG</a></section></main>`
const store = createTaskStore([{ id: 1, title: '理解构建产物', done: false }])
function renderTasks() {
  const list = document.querySelector('#tasks')
  list.replaceChildren(...store.snapshot().map(task => {
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.textContent = `${task.done ? '✓' : '○'} ${task.title}`
    button.addEventListener('click', () => { store.toggle(task.id); renderTasks() })
    item.append(button)
    return item
  }))
}
document.querySelector('#task-form').addEventListener('submit', event => {
  event.preventDefault()
  try { store.add(document.querySelector('#task-title').value); renderTasks(); document.querySelector('#task-error').textContent = '' }
  catch (error) { document.querySelector('#task-error').textContent = error.message }
})
let pendingReport
document.querySelector('#report').addEventListener('click', async () => {
  try {
    pendingReport ??= import('./report.js').catch(error => { pendingReport = undefined; throw error })
    const { summarize } = await pendingReport
    document.querySelector('#report-result').textContent = summarize(store.snapshot())
  } catch { document.querySelector('#report-result').textContent = '报告加载失败，请重试' }
})
renderTasks()

let micro = null
let microBusy = false
const microStatus = document.querySelector('#micro-status')
document.querySelector('#mount-child').addEventListener('click', async () => {
  if (micro || microBusy) return
  microBusy = true
  try {
    micro = loadMicroApp({ name: 'engineering-child', entry: 'http://127.0.0.1:3571/child/', container: '#micro-root', props: { title: document.querySelector('#child-title').value, onStatus: text => { microStatus.textContent = text } } }, { sandbox: { experimentalStyleIsolation: true } })
    await micro.mountPromise
    microStatus.textContent = '已挂载'
  } catch (error) { microStatus.textContent = `挂载失败: ${error.message}`; micro = null }
  finally { microBusy = false }
})
document.querySelector('#unmount-child').addEventListener('click', async () => {
  if (!micro || microBusy) return
  microBusy = true
  try { await micro.unmount(); micro = null; microStatus.textContent = '已卸载' }
  catch (error) { microStatus.textContent = `卸载失败: ${error.message}` }
  finally { microBusy = false }
})
document.querySelector('#update-child').addEventListener('click', async () => {
  if (!micro || microBusy) return
  try { await micro.update({ title: document.querySelector('#child-title').value, onStatus: text => { microStatus.textContent = text } }) }
  catch (error) { microStatus.textContent = `更新失败: ${error.message}` }
})

const childOrigin = 'http://127.0.0.1:3571'
let frame = null
let receive = null
const frameStatus = document.querySelector('#frame-status')
function removeFrame() {
  if (receive) window.removeEventListener('message', receive)
  receive = null
  frame?.remove()
  frame = null
  frameStatus.textContent = '已移除'
}
document.querySelector('#load-frame').addEventListener('click', () => {
  removeFrame()
  frame = document.createElement('iframe')
  frame.title = '跨源教学子页面'
  frame.src = `${childOrigin}/iframe.html`
  frame.sandbox = 'allow-scripts allow-same-origin'
  receive = event => {
    try { const message = acceptFrameMessage(event, childOrigin, frame?.contentWindow); frameStatus.textContent = `${message.type}: ${message.text}` }
    catch { }
  }
  window.addEventListener('message', receive)
  document.querySelector('#frame-root').append(frame)
  frameStatus.textContent = '等待 ready'
})
document.querySelector('#remove-frame').addEventListener('click', removeFrame)
document.querySelector('#send-frame').addEventListener('click', () => {
  frame?.contentWindow?.postMessage({ channel: 'engineering-lab', version: 1, type: 'set-title', text: document.querySelector('#frame-title').value }, childOrigin)
})
window.addEventListener('pagehide', removeFrame, { once: true })
