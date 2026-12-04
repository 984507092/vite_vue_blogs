import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter2 } from '@nestjs/event-emitter'
import { createEventApp, EventObservations, EventWork } from '../src/event-app.js'

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>(done => { resolve = done })
  return { promise, resolve }
}

test('real @OnEvent subscriptions run after Nest bootstrap and are not durable messages', async () => {
  const app = await createEventApp()
  try {
    const emitter = app.get(EventEmitter2)
    assert.equal(emitter.emit('lesson.created', { id: 'one' }), true)
    assert.equal(emitter.emit('lesson.created', { id: 'one' }), true)
    assert.deepEqual(app.get(EventObservations).created, ['one', 'one'])
    assert.equal(emitter.emit('lesson.absent', { id: 'lost' }), false)
  } finally { await app.close() }
})

test('emit returns a boolean before async listeners finish, emitAsync awaits their promises', async () => {
  const app = await createEventApp()
  try {
    const emitter = app.get(EventEmitter2)
    const gate = deferred()
    const finished = deferred()
    assert.equal(emitter.emit('lesson.wait', { id: 'fire', gate: gate.promise, finished: finished.resolve }), true)
    assert.deepEqual(app.get(EventObservations).completed, [])
    gate.resolve()
    await finished.promise
    assert.deepEqual(app.get(EventObservations).completed, ['fire'])
    const waited = deferred()
    let settled = false
    const result = emitter.emitAsync('lesson.wait', { id: 'await', gate: waited.promise }).then(values => { settled = true; return values })
    await Promise.resolve()
    assert.equal(settled, false)
    waited.resolve()
    assert.deepEqual(await result, ['stored:await'])
  } finally { await app.close() }
})

test('emitAsync propagates unsuppressed listener rejection without rolling back another listener', async () => {
  const app = await createEventApp()
  try {
    const emitter = app.get(EventEmitter2)
    await assert.rejects(emitter.emitAsync('lesson.failure'), /listener_failed/)
    const gate = deferred()
    const finished = deferred()
    await assert.rejects(emitter.emitAsync('lesson.multiple', { id: 'side-effect', gate: gate.promise, finished: finished.resolve }), /second_listener_failed/)
    gate.resolve()
    await finished.promise
    assert.deepEqual(app.get(EventObservations).completed, ['side-effect'])
  } finally { await app.close() }
})

test('Nest default suppression can turn listener errors into undefined even with emitAsync', async () => {
  const app = await createEventApp()
  try {
    assert.deepEqual(await app.get(EventEmitter2).emitAsync('lesson.suppressed'), [undefined])
  } finally { await app.close() }
})

test('shutdown aborts owned cooperative event work, awaits settlement and removes listeners', async () => {
  const app = await createEventApp()
  const emitter = app.get(EventEmitter2)
  const entered = deferred()
  const pending = emitter.emitAsync('lesson.slow', { id: 'slow', entered: entered.resolve })
  const outcome = pending.then(() => null, error => error as Error)
  await entered.promise
  assert.equal(app.get(EventWork).active, 1)
  await app.close()
  const reason = await outcome
  assert.equal(reason?.name, 'AbortError')
  assert.equal(app.get(EventWork).active, 0)
  assert.equal(app.get(EventWork).stopping, true)
  assert.equal(emitter.listenerCount('lesson.created'), 0)
})
