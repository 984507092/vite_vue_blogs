import assert from 'node:assert/strict'
import { reactive, ref, toRef } from 'vue'
const state = reactive({ name: 'Alice' })
const linked = toRef(state, 'name')
const copied = ref(state.name)
state.name = 'Bob'
assert.equal(linked.value, 'Bob')
assert.equal(copied.value, 'Alice')
linked.value = 'Carol'
assert.equal(state.name, 'Carol')
console.log({ source: state.name, copied: copied.value })
