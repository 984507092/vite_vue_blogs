import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('express', async base => {
  assert.deepEqual(await (await fetch(`${base}/api/notes/1`)).json(), { id: 1, title: 'seed' })
  assert.equal((await fetch(`${base}/api/notes/absent`)).status, 400)
  assert.equal((await fetch(`${base}/api/notes/999`)).status, 404)
  console.log('controller mapping, parameter pipe and service errors verified')
})
