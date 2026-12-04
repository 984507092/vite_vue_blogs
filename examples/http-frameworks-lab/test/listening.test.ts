import assert from 'node:assert/strict'
import test from 'node:test'
import express from 'express'
import { listenExpress, closeExpress } from '../src/listening.js'
import { createNestApp } from '../src/nest-app.js'

test('Express listening returns a real address and close releases the port', async () => {
  const app = express()
  app.get('/health', (_request, response) => { response.json({ ok: true }) })
  const first = await listenExpress(app)
  const port = Number(new URL(first.url).port)
  try {
    assert.equal(first.server.listening, true)
    assert.equal((await fetch(`${first.url}/health`)).status, 200)
  } finally { await closeExpress(first.server) }
  assert.equal(first.server.listening, false)
  const reused = await listenExpress(app, port)
  await closeExpress(reused.server)
})

test('Express address-in-use error is owned by the startup promise', async () => {
  const first = await listenExpress(express())
  try {
    await assert.rejects(listenExpress(express(), Number(new URL(first.url).port)), (error: unknown) => error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')
  } finally { await closeExpress(first.server) }
})

test('graceful HTTP close waits for in-flight response and stops listening', async () => {
  let release!: () => void
  let announce!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  const entered = new Promise<void>(resolve => { announce = resolve })
  const app = express()
  app.get('/wait', async (_request, response) => { announce(); await held; response.json({ completed: true }) })
  const running = await listenExpress(app)
  const responseTask = fetch(`${running.url}/wait`)
  await entered
  const closing = closeExpress(running.server, 2000)
  assert.equal(running.server.listening, false)
  release()
  assert.deepEqual(await (await responseTask).json(), { completed: true })
  await closing
})

test('Nest app.listen and app.close also release their owned HTTP port', async () => {
  const app = await createNestApp('express')
  let port = 0
  try {
    await app.listen(0, '127.0.0.1')
    const base = await app.getUrl()
    port = Number(new URL(base).port)
    assert.equal((await fetch(`${base}/api/health`)).status, 200)
  } finally { await app.close() }
  const reused = await listenExpress(express(), port)
  await closeExpress(reused.server)
})

test('HTTP close budget can force unfinished HTTP connections without pretending the work completed', async () => {
  let announce!: () => void
  let release!: () => void
  const entered = new Promise<void>(resolve => { announce = resolve })
  const held = new Promise<void>(resolve => { release = resolve })
  const app = express()
  app.get('/held', async (_request, response) => { announce(); await held; if (!response.destroyed) response.end('late') })
  const running = await listenExpress(app)
  const outcome = fetch(`${running.url}/held`).then(() => 'unexpected-success', () => 'connection-closed')
  await entered
  try {
    await closeExpress(running.server, 10)
    assert.equal(await outcome, 'connection-closed')
    assert.equal(running.server.listening, false)
  } finally { release() }
})
