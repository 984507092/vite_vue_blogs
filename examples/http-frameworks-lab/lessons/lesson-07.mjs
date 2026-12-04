import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('fastify', async (base, app) => {
  assert.equal(app.getHttpAdapter().getType(), 'fastify')
  assert.equal((await (await fetch(`${base}/api/health`)).json()).adapter, 'fastify')
  const response = await fetch(`${base}/api/notes`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'fastify adapter' }),
  })
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { id: 2, title: 'fastify adapter' })
  console.log('Nest FastifyAdapter used the same business service')
})
