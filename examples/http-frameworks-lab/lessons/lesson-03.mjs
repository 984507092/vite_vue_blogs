import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  const response = await fetch(`${base}/trace`, { headers: { 'x-trace-id': 'forged' } })
  const body = await response.json()
  assert.equal(body.trace, response.headers.get('x-trace-id'))
  assert.notEqual(body.trace, 'forged')
  assert.deepEqual(body.steps, ['trace', 'route'])
  console.log(body.steps)
})
