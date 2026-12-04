import http from 'node:http'
import { createClient } from 'redis'
import { createRedisService } from './redis-service.mjs'
import { createRepository } from './repository.mjs'

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6389', socket: { connectTimeout: 1500, reconnectStrategy: false } })
client.on('error', error => console.error('Redis:', error.message))
await client.connect()
const repository = createRepository()
const service = createRedisService(client, repository, { prefix: process.env.REDIS_PREFIX })

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  response.end(JSON.stringify(body))
}

async function body(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > 4096) throw new TypeError('Body too large')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') }
  catch { throw new TypeError('Invalid JSON body') }
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1')
    if (request.method === 'GET' && url.pathname === '/health') return send(response, 200, { status: await client.ping(), repositoryReads: repository.reads })
    if (request.method === 'GET' && /^\/articles\/[a-zA-Z0-9_-]+$/.test(url.pathname)) {
      const result = await service.getArticle(url.pathname.split('/').at(-1))
      return send(response, result.data === null ? 404 : 200, { ...result, repositoryReads: repository.reads })
    }
    if (request.method === 'POST' && url.pathname === '/rate-check') {
      const result = await service.rateCheck('local-demo')
      return send(response, result.allowed ? 200 : 429, result)
    }
    if (request.method === 'POST' && url.pathname === '/jobs') {
      const input = await body(request)
      return send(response, 201, { messageId: await service.enqueue(input.taskId) })
    }
    if (request.method === 'POST' && url.pathname === '/jobs/consume') return send(response, 200, { data: await service.consume() })
    send(response, 404, { error: 'Route not found' })
  } catch (error) {
    console.error(error.message)
    send(response, error instanceof TypeError ? 400 : 503, { error: error instanceof TypeError ? error.message : 'Dependency unavailable' })
  }
})
server.requestTimeout = 5000
server.listen(Number(process.env.PORT ?? 3513), '127.0.0.1', () => console.log('Redis lab: http://127.0.0.1:' + (process.env.PORT ?? 3513)))
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  server.close(async () => { await client.close(); process.exitCode = 0 })
  setTimeout(() => process.exit(1), 6000).unref()
})
