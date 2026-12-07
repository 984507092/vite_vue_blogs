import { expect, it } from 'vitest'
import { JSDOM } from 'jsdom'
it('hydrates actual Vue server HTML and responds to a click', async () => {
  const dom = new JSDOM('<div id="app"></div>', { url: 'http://127.0.0.1:3570/ssr' })
  const names = ['window', 'document', 'Element', 'HTMLElement', 'SVGElement', 'Node']
  const originals = new Map(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]))
  for (const name of names) Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] })
  let app
  try {
    const { renderToString } = await import('@vue/server-renderer')
    const { createPageApp } = await import('../apps/render/src/app.js')
    const initial = { title: 'hydrate', count: 0, source: 'test' }
    const root = dom.window.document.querySelector('#app')
    root.innerHTML = await renderToString(createPageApp(initial))
    const button = root.querySelector('button')
    app = createPageApp(initial)
    app.mount(root)
    expect(root.querySelector('button')).toBe(button)
    button.click()
    await Promise.resolve()
    expect(button.textContent).toBe('计数 1')
  } finally {
    app?.unmount()
    for (const name of names) {
      const descriptor = originals.get(name)
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else delete globalThis[name]
    }
    dom.window.close()
  }
})
