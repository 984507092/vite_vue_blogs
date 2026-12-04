import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  const response = await fetch(`${base}/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { framework: 'express', ok: true })
  console.log('Express application handled a real HTTP request')
})
