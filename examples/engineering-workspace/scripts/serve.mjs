import fs from 'node:fs/promises'
import path from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { renderPage } from '../apps/render/src/server.js'
const root = path.resolve(import.meta.dirname, '..')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json' }
async function sendFile(response, directory, relative) {
  const base = path.resolve(root, directory)
  const target = path.resolve(base, relative)
  if (!target.startsWith(base + path.sep)) throw new Error('invalid_path')
  const data = await fs.readFile(target)
  response.writeHead(200, { 'content-type': types[path.extname(target)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
  response.end(data)
}
async function host(request, response) {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405, { allow: 'GET, HEAD' }); response.end(); return }
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    if (pathname === '/ssr') {
      const manifest = JSON.parse(await fs.readFile(path.join(root, 'apps/render/dist/.vite/manifest.json'), 'utf8'))
      const html = await renderPage({ title: '请求时的 SSR 页面', count: 0, source: '每次请求独立构造' }, `/render/${manifest['src/client.js'].file}`)
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); response.end(html); return
    }
    if (pathname.startsWith('/render/')) return await sendFile(response, 'apps/render/dist', pathname.slice(8))
    if (pathname.startsWith('/ssg/')) return await sendFile(response, 'apps/render/dist/ssg', pathname.slice(5))
    return await sendFile(response, 'apps/host/dist', pathname === '/' ? 'index.html' : pathname.slice(1))
  } catch { response.writeHead(404); response.end('not_found') }
}
async function child(request, response) {
  response.setHeader('access-control-allow-origin', 'http://127.0.0.1:3570')
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    if (pathname === '/child/' || pathname === '/child/index.html') return await sendFile(response, 'apps/child', 'index.html')
    if (pathname.startsWith('/child/')) return await sendFile(response, 'apps/child/dist', pathname.slice(7))
    if (pathname === '/iframe.html' || pathname === '/iframe.js') return await sendFile(response, 'apps/child', pathname.slice(1))
    response.writeHead(404); response.end('not_found')
  } catch { response.writeHead(404); response.end('not_found') }
}
const servers = [createServer(host), createServer(child)]
try {
  for (const [index, server] of servers.entries()) { server.listen(3570 + index, '127.0.0.1'); await once(server, 'listening') }
} catch (error) { for (const server of servers) server.close(); throw error }
console.log('host http://127.0.0.1:3570 · child http://127.0.0.1:3571/child/')
let closing = false
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  if (closing) return
  closing = true
  for (const server of servers) server.close()
})
