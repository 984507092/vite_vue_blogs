import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  const send = body => fetch(`${base}/items`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body,
  })
  assert.equal((await send('{')).status, 400)
  assert.equal((await send(JSON.stringify({ title: 'x'.repeat(2000) }))).status, 413)
  assert.equal((await send(JSON.stringify({ title: 4 }))).status, 400)
  assert.equal((await send(JSON.stringify({ title: 'valid' }))).status, 201)
  console.log('transport bytes, JSON syntax, value shape and success are separate')
})
