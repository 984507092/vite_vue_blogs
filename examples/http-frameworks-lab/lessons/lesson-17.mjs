import assert from 'node:assert/strict'
import { NotesService } from '../dist/src/nest-app.js'
import { withNest } from './support.mjs'
await withNest('fastify', async (_base, app) => {
  const service = app.get(NotesService)
  assert.equal(service.list().ready, true)
  assert.deepEqual(service.read(1), { id: 1, title: 'seed' })
  const added = service.add('write')
  const snapshot = service.list()
  snapshot.items[0].title = 'mutated outside'
  assert.deepEqual(service.read(added.id), added)
  assert.equal(service.read(1).title, 'seed')
  console.log('async factory resolved before reads and writes; snapshots are copied')
})
