import { renderToString } from '@vue/server-renderer'
import { createPageApp } from './app.js'
export function serializeInitial(initial) { return JSON.stringify(initial).replace(/</g, '\\u003c') }
export async function renderPage(initial, clientAsset) {
  const html = await renderToString(createPageApp(initial))
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><title>渲染实验</title></head><body><div id="app">${html}</div><script type="application/json" id="initial">${serializeInitial(initial)}</script><script type="module" src="${clientAsset}"></script></body></html>`
}
