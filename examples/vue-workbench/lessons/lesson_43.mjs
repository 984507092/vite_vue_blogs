import assert from 'node:assert/strict'
const reads = []
const target = { first: 'Alice', get full() { return this.first + ' Chen' } }
const proxy = new Proxy(target, { get(object, key, receiver) { reads.push(key); return Reflect.get(object, key, receiver) } })
assert.equal(proxy.full, 'Alice Chen')
assert.deepEqual(reads, ['full', 'first'])
console.log(reads)
