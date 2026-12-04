import assert from 'node:assert/strict'
import { withNest } from './support.mjs'
await withNest('express', async base => {
  const notes = await (await fetch(`${base}/api/notes/clock`)).json()
  const audit = await (await fetch(`${base}/api/audit/clock`)).json()
  assert.equal(notes.id, audit.id)
  console.log('two feature modules consume the same exported shared clock')
})
