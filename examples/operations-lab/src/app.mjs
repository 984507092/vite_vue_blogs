import http from 'node:http'
import { access, mkdir, readFile, writeFile, link, unlink } from 'node:fs/promises'
import { constants } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export function createApp({ dataDirectory, version = 'local', logger = console.log }) {
  let requests = 0
  let ready = true
  const started = Date.now()
  const server = http.createServer(async (request, response) => {
    const requestId = randomUUID()
    const start = performance.now()
    response.setHeader('x-request-id', requestId)
    response.setHeader('content-type', 'application/json; charset=utf-8')
    response.setHeader('cache-control', 'no-store')
    requests += 1
    let requestPath = 'invalid-target'
    const send = (status, body) => { response.writeHead(status); response.end(JSON.stringify(body)) }
    response.on('finish', () => logger(JSON.stringify({ level: 'info', event: 'request.finished', requestId, method: request.method, path: requestPath, status: response.statusCode, durationMs: Math.round(performance.now() - start) })))
    try {
      let url
      try { url = new URL(request.url, 'http://localhost') }
      catch { return send(400, { error: 'Invalid request target', requestId }) }
      requestPath = url.pathname
      if (request.method !== 'GET') return send(405, { error: 'Method not allowed', requestId })
      if (url.pathname === '/health/live') return send(200, { live: true })
      if (url.pathname === '/health/ready') {
        if (!ready) return send(503, { ready: false })
        await access(dataDirectory, constants.R_OK | constants.W_OK)
        return send(200, { ready: true })
      }
      if (url.pathname === '/version') return send(200, { version })
      if (url.pathname === '/metrics') return send(200, { requests, uptimeSeconds: Math.floor((Date.now() - started) / 1000) })
      if (url.pathname === '/notes') {
        const notes = JSON.parse(await readFile(path.join(dataDirectory, 'notes.json'), 'utf8'))
        return send(200, { data: notes })
      }
      return send(404, { error: 'Route not found', requestId })
    } catch (error) {
      logger(JSON.stringify({ level: 'error', event: 'request.failed', requestId, error: error.message }))
      return send(503, { error: 'Dependency unavailable', requestId })
    }
  })
  server.requestTimeout = 5000
  return { server, markUnready() { ready = false } }
}

export async function initializeData(dataDirectory) {
  await mkdir(dataDirectory, { recursive: true })
  const filename = path.join(dataDirectory, 'notes.json')
  try { await writeFile(filename, JSON.stringify([{ id: '1', title: '运维实验', content: '验证版本、健康与恢复。' }], null, 2), { flag: 'wx' }) }
  catch (error) { if (error.code !== 'EEXIST') throw error }
}

export async function atomicWrite(filename, content) {
  const temporary = filename + '.' + randomUUID() + '.tmp'
  await writeFile(temporary, content, { flag: 'wx' })
  try { await link(temporary, filename) } finally { await unlink(temporary) }
}
