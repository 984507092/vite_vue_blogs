import assert from 'node:assert/strict'
import 'reflect-metadata'
import { NotesController, definitionEvents } from '../dist/src/nest-app.js'
const types = Reflect.getMetadata('design:paramtypes', NotesController)
assert.deepEqual(types.map(type => type.name), ['NotesService', 'ClockService'])
assert.deepEqual(definitionEvents, ['factory:notes.read'])
assert.equal(Reflect.getMetadata('lab:route-label', NotesController.prototype.context), 'notes.read')
console.log('class-definition metadata exists before any request')
