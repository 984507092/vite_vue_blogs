import assert from 'node:assert/strict'
import { nextTick, ref, watchEffect } from 'vue'
const enabled = ref(true)
const count = ref(1)
const seen = []
const stop = watchEffect(() => seen.push(enabled.value ? count.value : 0))
count.value = 2
await nextTick()
enabled.value = false
await nextTick()
count.value = 3
await nextTick()
assert.deepEqual(seen, [1, 2, 0])
stop()
console.log(seen)
