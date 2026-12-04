import assert from 'node:assert/strict'
import { nextTick, ref, watch } from 'vue'
const value = ref(0)
const events = []
const stop = watch(value, next => events.push(next))
value.value = 1
await nextTick()
assert.deepEqual(events, [1])
stop()
value.value = 2
await nextTick()
assert.deepEqual(events, [1])
console.log('behavior assertions passed')
