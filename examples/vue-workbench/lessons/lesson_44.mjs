import assert from 'node:assert/strict'
const bucket = new WeakMap()
let active
function track(target, key) {
  if (!active) return
  let keys = bucket.get(target)
  if (!keys) bucket.set(target, keys = new Map())
  let effects = keys.get(key)
  if (!effects) keys.set(key, effects = new Set())
  effects.add(active)
}
const target = {}
const first = () => {}
const second = () => {}
active = first; track(target, 'a'); track(target, 'a')
active = second; track(target, 'b')
active = undefined
assert.equal(bucket.get(target).get('a').size, 1)
assert(bucket.get(target).get('b').has(second))
console.log('target-key-effect collected')
