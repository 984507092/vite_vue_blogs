import assert from 'node:assert/strict'
import { computed, reactive } from 'vue'
const original = { count: 1, name: 'Alice' }
const state = reactive(original)
const { count } = state
const total = computed(() => state.count + 1)
state.count = 4
assert.equal(count, 1)
assert.equal(total.value, 5)
assert.notEqual(state, original)
console.log({ snapshot: count, current: state.count, total: total.value })
