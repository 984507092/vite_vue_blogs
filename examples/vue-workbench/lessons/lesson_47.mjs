import assert from 'node:assert/strict'
const oldKeys = ['a', 'b', 'c']
const nextKeys = ['c', 'a', 'd']
if (new Set(nextKeys).size !== nextKeys.length) throw new Error('duplicate_key')
const oldIndex = new Map(oldKeys.map((key, index) => [key, index]))
const reused = nextKeys.filter(key => oldIndex.has(key))
const created = nextKeys.filter(key => !oldIndex.has(key))
const removed = oldKeys.filter(key => !nextKeys.includes(key))
console.log({ reused, created, removed, oldPositions: reused.map(key => oldIndex.get(key)) })
assert.deepEqual(created, ['d'])
assert.deepEqual(removed, ['b'])
