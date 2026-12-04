import assert from 'node:assert/strict'
const target = { count: 1 }
const events = []
const proxy = new Proxy(target, { get(object, key, receiver) { events.push(['get', key]); return Reflect.get(object, key, receiver) }, set(object, key, value, receiver) { events.push(['set', key]); return Reflect.set(object, key, value, receiver) } })
proxy.count = 2
assert.equal(proxy.count, 2)
const before = events.length
target.count = 3
assert.equal(events.length, before)
console.log(events)
