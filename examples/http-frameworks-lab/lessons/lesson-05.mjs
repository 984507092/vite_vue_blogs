import assert from 'node:assert/strict'
import { withFastify } from './support.mjs'
await withFastify(async base => {
  const send = title => fetch(`${base}/items`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title }),
  })
  assert.equal((await send(42)).status, 400)
  const response = await send('fastify')
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { id: 1, title: 'fastify' })
  console.log('Fastify validated input and serialized the public response')
})
