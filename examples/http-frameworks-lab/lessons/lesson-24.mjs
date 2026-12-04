import assert from 'node:assert/strict'
import express from 'express'
import { listenExpress, closeExpress } from '../dist/src/listening.js'
import { createNestApp } from '../dist/src/nest-app.js'
const expressApp = express()
expressApp.get('/health', (_request, response) => response.json({ ok: true }))
const running = await listenExpress(expressApp)
const port = Number(new URL(running.url).port)
try {
  assert.equal((await fetch(`${running.url}/health`)).status, 200)
  await assert.rejects(listenExpress(express(), port), error => error.code === 'EADDRINUSE')
} finally { await closeExpress(running.server) }
assert.equal(running.server.listening, false)
const app = await createNestApp('express')
try {
  await app.listen(port, '127.0.0.1')
  assert.equal((await fetch(`${await app.getUrl()}/api/health`)).status, 200)
} finally { await app.close() }
const reused = await listenExpress(express(), port)
await closeExpress(reused.server)
console.log('listening, EADDRINUSE, Express/Nest close and port reuse verified')
