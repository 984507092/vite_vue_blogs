import assert from 'node:assert/strict'
import { EventEmitter2 } from '@nestjs/event-emitter'
import { createEventApp, EventObservations } from '../dist/src/event-app.js'
const app = await createEventApp()
try {
  const emitter = app.get(EventEmitter2)
  assert.equal(emitter.emit('lesson.created', { id: 'one' }), true)
  assert.equal(emitter.emit('lesson.created', { id: 'one' }), true)
  assert.equal(emitter.emit('lesson.absent', { id: 'lost' }), false)
  assert.deepEqual(app.get(EventObservations).created, ['one', 'one'])
  console.log('real @OnEvent subscription; duplicates stay duplicates; missing listener loses event')
} finally { await app.close() }
