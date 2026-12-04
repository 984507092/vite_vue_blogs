import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  assert.deepEqual(await (await fetch(`${base}/items/7?limit=2`)).json(), { id: 7, limit: 2 })
  assert.equal((await fetch(`${base}/items/word`)).status, 400)
  assert.equal((await fetch(`${base}/absent`)).status, 404)
  const response = await fetch(`${base}/items`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: ' route ' }),
  })
  assert.equal(response.status, 201)
  assert.deepEqual(await response.json(), { id: 1, title: 'route' })
  console.log('path, query, body, method and status verified')
})
