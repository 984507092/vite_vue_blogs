import assert from 'node:assert/strict'
import { withExpress } from './support.mjs'
await withExpress(async base => {
  for (const route of ['async-failure', 'callback-failure']) {
    const response = await fetch(`${base}/${route}`)
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { error: 'internal_error' })
  }
  assert.equal((await fetch(`${base}/health`)).status, 200)
  console.log('returned promise and callback error paths both reached error middleware')
})
