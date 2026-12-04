import assert from 'node:assert/strict'
import { NotesService } from '../dist/src/nest-app.js'
import { withNest } from './support.mjs'
await withNest('express', async (base, app) => {
  const service = app.get(NotesService)
  assert.equal(service, app.get(NotesService))
  service.add('container-owned service')
  const body = await (await fetch(`${base}/api/notes/2`)).json()
  assert.deepEqual(body, { id: 2, title: 'container-owned service' })
  console.log('HTTP controller and direct container lookup share one provider')
})
