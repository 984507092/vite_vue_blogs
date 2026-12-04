import assert from 'node:assert/strict'
import { computed, ref } from 'vue'
const prices = ref([2, 3])
let evaluations = 0
const total = computed(() => { evaluations += 1; return prices.value.reduce((sum, value) => sum + value, 0) })
assert.equal(total.value, 5)
assert.equal(total.value, 5)
assert.equal(evaluations, 1)
prices.value.push(4)
assert.equal(total.value, 9)
assert.equal(evaluations, 2)
console.log({ total: total.value, evaluations })
