import assert from 'node:assert/strict'
import { reactive, toRefs } from 'vue'
const state = reactive({ count: 1, label: 'A' })
const references = toRefs(state)
const { count, label } = references
count.value = 3
state.label = 'B'
assert.equal(state.count, 3)
assert.equal(label.value, 'B')
state.extra = 'later'
assert.equal('extra' in references, false)
console.log({ count: count.value, label: label.value, extraLinked: 'extra' in references })
