import { createTaskStore } from '@eng/domain'

export function createLifecycle(environment) {
  let mounted = null
  let timer = null
  let onHash = null
  let updateTitle = null
  let cleanupClick = null
  return {
    async bootstrap() {},
    async mount(props = {}) {
      if (mounted) throw new Error('already_mounted')
      const container = props.container ?? environment.document
      const root = container.querySelector('#child-root')
      if (!root) throw new Error('child_root_missing')
      const store = createTaskStore()
      const heading = environment.document.createElement('h3')
      const details = environment.document.createElement('p')
      const button = environment.document.createElement('button')
      button.textContent = '子应用增加任务'
      updateTitle = value => { heading.textContent = String(value ?? '子应用').slice(0, 80) }
      updateTitle(props.title)
      let count = 0
      const update = () => { details.textContent = `子任务 ${store.snapshot().length} · 心跳 ${count} · hash ${environment.window.location.hash || '(空)'}` }
      const add = () => { store.add(`子任务 ${store.snapshot().length + 1}`); update() }
      button.addEventListener('click', add)
      cleanupClick = () => button.removeEventListener('click', add)
      onHash = update
      environment.window.addEventListener('hashchange', onHash)
      timer = environment.setInterval(() => { count += 1; update() }, 1000)
      root.replaceChildren(heading, details, button)
      mounted = root
      update()
      props.onStatus?.('子应用已就绪')
    },
    async update(props = {}) { if (!mounted) throw new Error('not_mounted'); updateTitle(props.title); props.onStatus?.('标题已更新') },
    async unmount() {
      if (!mounted) return
      environment.clearInterval(timer)
      environment.window.removeEventListener('hashchange', onHash)
      cleanupClick()
      mounted.replaceChildren()
      mounted = null
      timer = null
      onHash = null
      updateTitle = null
      cleanupClick = null
    },
  }
}
