import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('express', async (base, app) => {
  assert.equal(app.getHttpAdapter().getType(), 'express')
  assert.equal((await (await fetch(`${base}/api/health`)).json()).adapter, 'express')
  assert.equal((await fetch(`${base}/api/notes/not-a-number`)).status, 400)
  console.log('Nest ExpressAdapter + Controller + Pipe handled real HTTP')
})
