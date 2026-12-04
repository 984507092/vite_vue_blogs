import assert from 'node:assert/strict'
import { nextTick, ref, watch } from 'vue'
const query = ref('a')
const seen = []
const stop = watch(query, (value, old) => seen.push([old, value]))
query.value = 'b'
query.value = 'c'
await nextTick()
assert.deepEqual(seen, [['a', 'c']])
stop()
query.value = 'd'
await nextTick()
assert.equal(seen.length, 1)
console.log(seen)
