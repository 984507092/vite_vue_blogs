import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import test from 'node:test'
import { createExpressApp } from '../src/express-app.js'
import { createFastifyApp } from '../src/fastify-app.js'
import { createNestApp, inspectMissingExport } from '../src/nest-app.js'

async function withExpress(run: (base: string) => Promise<void>) {
  const server = createExpressApp().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address() as AddressInfo
  try { await run(`http://127.0.0.1:${address.port}`) }
  finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())) }
}

test('Express has a real server and explicit routing contract', async () => {
  await withExpress(async base => {
    assert.deepEqual(await (await fetch(`${base}/health`)).json(), { framework: 'express', ok: true })
    assert.deepEqual(await (await fetch(`${base}/items/7?limit=2`)).json(), { id: 7, limit: 2 })
    assert.equal((await fetch(`${base}/items/zero`)).status, 400)
    assert.equal((await fetch(`${base}/missing`)).status, 404)
  })
})

test('Express middleware runs in registered order and generates trace IDs', async () => {
  await withExpress(async base => {
    const response = await fetch(`${base}/trace`, { headers: { 'x-trace-id': 'forged' } })
    const body = await response.json() as { trace: string; steps: string[] }
    assert.equal(response.headers.get('x-trace-id'), body.trace)
    assert.notEqual(body.trace, 'forged')
    assert.deepEqual(body.steps, ['trace', 'route'])
  })
})

test('Express 5 catches returned promise rejection and explicit callback next(error)', async () => {
  await withExpress(async base => {
    for (const endpoint of ['async-failure', 'callback-failure']) {
      const response = await fetch(`${base}/${endpoint}`)
      assert.equal(response.status, 500)
      assert.deepEqual(await response.json(), { error: 'internal_error' })
    }
    assert.equal((await fetch(`${base}/health`)).status, 200)
  })
})

test('Express distinguishes JSON syntax, byte limit, schema and successful body', async () => {
  await withExpress(async base => {
    const headers = { 'content-type': 'application/json' }
    const send = (body: string) => fetch(`${base}/items`, { method: 'POST', headers, body })
    assert.equal((await send('{')).status, 400)
    assert.equal((await send(JSON.stringify({ title: 'x'.repeat(2000) }))).status, 413)
    assert.equal((await send(JSON.stringify({ title: 7 }))).status, 400)
    const valid = await send(JSON.stringify({ title: ' note ' }))
    assert.equal(valid.status, 201)
    assert.deepEqual(await valid.json(), { id: 1, title: 'note' })
  })
})

test('Fastify schema, hooks, serializer and async error handling execute', async () => {
  const app = createFastifyApp()
  try {
    await app.listen({ port: 0, host: '127.0.0.1' })
    const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}`
    assert.equal((await fetch(`${base}/health`)).status, 200)
    const headers = { 'content-type': 'application/json' }
    const invalid = await fetch(`${base}/items`, { method: 'POST', headers, body: JSON.stringify({ title: 42 }) })
    assert.equal(invalid.status, 400)
    const valid = await fetch(`${base}/items`, { method: 'POST', headers, body: JSON.stringify({ title: 'fastify' }) })
    assert.equal(valid.status, 201)
    assert.deepEqual(await valid.json(), { id: 1, title: 'fastify' })
    assert.equal((await fetch(`${base}/async-failure`)).status, 500)
    assert.equal((await fetch(`${base}/health`)).status, 200)
    assert.match(valid.headers.get('x-lab-trace') ?? '', /^[0-9a-f-]{36}$/)
  } finally { await app.close() }
})

for (const adapter of ['express', 'fastify'] as const) {
  test(`Nest ${adapter} adapter runs actual HTTP routing, DI and validation`, async () => {
    const app = await createNestApp(adapter)
    try {
      await app.listen(0, '127.0.0.1')
      const base = await app.getUrl()
      const health = await (await fetch(`${base}/api/health`)).json() as { adapter: string }
      assert.equal(health.adapter, adapter)
      const list = await (await fetch(`${base}/api/notes`)).json() as { items: unknown[]; ready: boolean }
      assert.equal(list.ready, true)
      assert.equal(list.items.length, 1)
      const headers = { 'content-type': 'application/json' }
      assert.equal((await fetch(`${base}/api/notes`, { method: 'POST', headers, body: JSON.stringify({ title: 4 }) })).status, 400)
      const created = await fetch(`${base}/api/notes`, { method: 'POST', headers, body: JSON.stringify({ title: 'adapter' }) })
      assert.equal(created.status, 201)
      assert.deepEqual(await created.json(), { id: 2, title: 'adapter' })
      assert.equal((await fetch(`${base}/api/notes/not-an-integer`)).status, 400)
      assert.equal((await fetch(`${base}/api/notes/999`)).status, 404)
    } finally { await app.close() }
  })
}

test('Nest shared module exports reuse one clock provider identity', async () => {
  const app = await createNestApp('express')
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    const first = await (await fetch(`${base}/api/notes/clock`)).json() as { id: string }
    const second = await (await fetch(`${base}/api/audit/clock`)).json() as { id: string }
    assert.equal(first.id, second.id)
  } finally { await app.close() }
})

test('Nest metadata factory and request parameter extraction keep phases distinct', async () => {
  const app = await createNestApp('fastify')
  try {
    await app.listen(0, '127.0.0.1')
    const response = await fetch(`${await app.getUrl()}/api/notes/context`, { headers: { 'x-role': 'admin' } })
    const body = await response.json() as { label: string; execution: string[]; factoryCalls: number }
    assert.equal(body.label, 'notes.read')
    assert.deepEqual(body.execution, ['guard', 'handler'])
    assert.equal(body.factoryCalls, 1)
  } finally { await app.close() }
})

test('Nest missing module export fails rather than silently creating an inaccessible dependency', async () => {
  await assert.rejects(inspectMissingExport(), /MissingExportConsumer|HiddenClock/)
})
