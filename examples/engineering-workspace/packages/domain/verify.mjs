import assert from 'node:assert/strict'
import { createTaskStore } from './src/index.js'
const store = createTaskStore()
assert.equal(store.add('verified').title, 'verified')
console.log('domain verified')
