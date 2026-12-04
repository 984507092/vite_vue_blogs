import assert from 'node:assert/strict'
import test from 'node:test'
import type { INestApplication } from '@nestjs/common'
import { createLab } from './app.js'

interface ScopeSnapshot {
  singleton: { left: number; right: number }
  request: { left: number; right: number }
  transient: { left: number; right: number; repeatedLeft: number }
  controller: number
  counts: Record<string, number>
}

async function withLab(run: (base: string, app: INestApplication) => Promise<void>, middleware = true) {
  const app = await createLab({ middleware })
  try {
    await app.listen(0, '127.0.0.1')
    await run(await app.getUrl(), app)
  } finally {
    await app.close()
  }
}

test('middleware generates context before guard and parameter decorator', async () => {
  await withLab(async base => {
    const response = await fetch(`${base}/context`, { headers: { 'x-lab-request-id': 'forged' } })
    assert.equal(response.status, 200)
    const body = await response.json() as { traceId: string; events: string[] }
    assert.match(body.traceId, /^[0-9a-f-]{36}$/)
    assert.equal(body.traceId, response.headers.get('x-lab-request-id'))
    assert.notEqual(body.traceId, 'forged')
    assert.deepEqual(body.events, ['middleware', 'guard', 'handler'])
  })
})

test('default singleton instances persist across requests', async () => {
  await withLab(async base => {
    const first = await (await fetch(`${base}/singleton`)).json() as { id: number; controller: number; counts: Record<string, number> }
    const second = await (await fetch(`${base}/singleton`)).json() as typeof first
    assert.equal(first.id, second.id)
    assert.equal(first.controller, second.controller)
    assert.equal(second.counts.singleton, 1)
    assert.equal(second.counts.singletonController, 1)
  })
})

test('request scope shares within a request and bubbles to consumers', async () => {
  await withLab(async base => {
    const first = await (await fetch(`${base}/scopes`)).json() as ScopeSnapshot
    const second = await (await fetch(`${base}/scopes`)).json() as ScopeSnapshot
    assert.equal(first.request.left, first.request.right)
    assert.equal(second.request.left, second.request.right)
    assert.notEqual(first.request.left, second.request.left)
    assert.equal(first.singleton.left, second.singleton.right)
    assert.equal(second.counts.request, 2)
    assert.equal(second.counts.consumerLeft, 2)
    assert.equal(second.counts.consumerRight, 2)
    assert.equal(second.counts.requestController, 2)
    assert.notEqual(first.controller, second.controller)
  })
})

test('transient scope creates per consumer rather than per method call', async () => {
  await withLab(async base => {
    const first = await (await fetch(`${base}/scopes`)).json() as ScopeSnapshot
    const second = await (await fetch(`${base}/scopes`)).json() as ScopeSnapshot
    assert.notEqual(first.transient.left, first.transient.right)
    assert.equal(first.transient.left, first.transient.repeatedLeft)
    assert.notEqual(first.transient.left, second.transient.left)
    assert.equal(second.counts.transient, 4)
  })
})

test('custom parameter decorator rejects a missing middleware prerequisite', async () => {
  await withLab(async base => {
    const response = await fetch(`${base}/context`)
    assert.equal(response.status, 500)
    const body = await response.json() as { message: string }
    assert.equal(body.message, 'trace_context_missing')
  }, false)
})
