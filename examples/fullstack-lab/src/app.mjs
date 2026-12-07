import { randomUUID } from 'node:crypto'
import { Problem, parseTask, searchTasks } from './domain.mjs'

async function readJson(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > 65536) {
      // 继续消耗请求体，保证仍可返回明确的 413。
      for await (const _chunk of request) { /* drain */ }
      throw new Problem(413, 'request body too large')
    }
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new Problem(400, 'invalid JSON') }
}

export function createApp({ repository, identities, buildId = 'development', log = console.log }) {
  return async (request, response) => {
    const requestId = randomUUID()
    const started = performance.now()
    const url = new URL(request.url, 'http://localhost')
    let status = 500
    function send(code, body) {
      status = code
      response.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'x-request-id': requestId, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
      response.end(JSON.stringify(body))
    }
    try {
      if (request.method === 'GET' && url.pathname === '/api/health/live') return send(200, { status: 'live', buildId })
      if (request.method === 'GET' && url.pathname === '/api/health/ready') {
        try { await repository.ping(); return send(200, { status: 'ready', buildId }) } catch { return send(503, { error: 'not ready', requestId, buildId }) }
      }
      const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1]
      const owner = identities.get(token)
      if (!owner) throw new Problem(401, 'authentication required')
      if (url.pathname === '/api/tasks') {
        if (request.method === 'GET') return send(200, { tasks: await repository.list(owner) })
        if (request.method !== 'POST') throw new Problem(405, 'method not allowed')
        const key = request.headers['idempotency-key']
        if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(key)) throw new Problem(400, 'valid idempotency-key required')
        const task = parseTask(await readJson(request))
        const result = await repository.create(owner, key, task)
        return send(result.replayed ? 200 : 201, result)
      }
      const taskId = url.pathname.match(/^\/api\/tasks\/([a-f0-9-]{36})$/)?.[1]
      if (taskId && request.method === 'PATCH') {
        const input = await readJson(request)
        if (!Number.isSafeInteger(input?.version) || input.version < 1 || !['todo', 'done'].includes(input.status)) throw new Problem(400, 'version and status required')
        return send(200, { task: await repository.update(owner, taskId, input.version, input.status) })
      }
      const jobId = url.pathname.match(/^\/api\/jobs\/([a-f0-9-]{36})$/)?.[1]
      if (jobId && request.method === 'GET') {
        const job = await repository.job(owner, jobId)
        if (!job) throw new Problem(404, 'job not found')
        return send(200, { job })
      }
      if (url.pathname === '/api/search' && request.method === 'GET') {
        const query = url.searchParams.get('q') ?? ''
        if (query.length > 200) throw new Problem(400, 'query too long')
        return send(200, { tasks: searchTasks(await repository.list(owner), query) })
      }
      throw new Problem(404, 'route not found')
    } catch (error) {
      send(error instanceof Problem ? error.status : 500, { error: error instanceof Problem ? error.message : 'internal error', requestId })
    } finally {
      // 不记录 token、正文、SQL、完整URL查询值。
      log(JSON.stringify({ event: 'http.request', requestId, method: request.method, path: url.pathname.replace(/[a-f0-9-]{36}/g, ':id'), status, durationMs: Math.round(performance.now() - started) }))
    }
  }
}
