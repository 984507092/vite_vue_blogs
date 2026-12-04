import assert from 'node:assert/strict'
import { EventEmitter2 } from '@nestjs/event-emitter'
import { createEventApp, EventObservations, EventWork } from '../dist/src/event-app.js'
const app = await createEventApp()
const emitter = app.get(EventEmitter2)
try {
  let release
  const gate = new Promise(resolve => { release = resolve })
  let done = false
  const completion = emitter.emitAsync('lesson.wait', { id: 'awaited', gate }).then(values => { done = true; return values })
  await Promise.resolve()
  assert.equal(done, false)
  release()
  assert.deepEqual(await completion, ['stored:awaited'])
  assert.deepEqual(app.get(EventObservations).completed, ['awaited'])
  await assert.rejects(emitter.emitAsync('lesson.failure'), /listener_failed/)
  assert.deepEqual(await emitter.emitAsync('lesson.suppressed'), [undefined])
  let started
  const entered = new Promise(resolve => { started = resolve })
  const pending = emitter.emitAsync('lesson.slow', { id: 'closing', entered: started })
  const outcome = pending.then(() => null, error => error)
  await entered
  await app.close()
  assert.equal((await outcome).name, 'AbortError')
  assert.equal(app.get(EventWork).active, 0)
  console.log('emitAsync waiting, error policy and cooperative shutdown verified')
} finally { if (!app.get(EventWork).stopping) await app.close() }
