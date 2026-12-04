import assert from 'node:assert/strict'
import 'reflect-metadata'
import { LessonRoute } from '../dist/src/nest-app.js'
import { withNest } from './support.mjs'
class Example { execute() { return 'unchanged' } }
const descriptor = Object.getOwnPropertyDescriptor(Example.prototype, 'execute')
LessonRoute('example.read')(Example.prototype, 'execute', descriptor)
assert.equal(Reflect.getMetadata('lab:route-label', Example.prototype.execute), 'example.read')
assert.equal(new Example().execute(), 'unchanged')
await withNest('express', async base => {
  const body = await (await fetch(`${base}/api/notes/context`)).json()
  assert.equal(body.label, 'notes.read')
  assert.deepEqual(body.execution, ['guard', 'handler'])
})
console.log('factory attached data; a separate guard consumed it at request time')
