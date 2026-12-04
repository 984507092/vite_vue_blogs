import assert from 'node:assert/strict'
import { computed, ref, version } from 'vue'
const source = ref(2)
const value = computed(() => source.value * 3)
assert.equal(value.value, 6)
source.value = 4
assert.equal(value.value, 12)
console.log({ vueVersion: version, observed: value.value })
