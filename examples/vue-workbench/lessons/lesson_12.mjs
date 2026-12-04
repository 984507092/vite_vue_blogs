import assert from 'node:assert/strict'
import { computed, ref } from 'vue'
const count = ref(1)
const snapshot = count.value
const doubled = computed(() => count.value * 2)
count.value = 3
assert.equal(snapshot, 1)
assert.equal(doubled.value, 6)
const user = ref({ name: 'Alice' })
const old = user.value
user.value = { name: 'Bob' }
assert.equal(old.name, 'Alice')
assert.equal(user.value.name, 'Bob')
console.log({ count: count.value, doubled: doubled.value, snapshot })
