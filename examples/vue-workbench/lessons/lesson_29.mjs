import assert from 'node:assert/strict'
import { createPinia, defineStore, storeToRefs } from 'pinia'
const useCounter = defineStore('lesson-counter', { state: () => ({ count: 0 }), getters: { doubled: state => state.count * 2 }, actions: { increment() { this.count++ } } })
const store = useCounter(createPinia())
const { count, doubled } = storeToRefs(store)
store.increment()
assert.equal(count.value, 1)
assert.equal(doubled.value, 2)
console.log(count.value, doubled.value)
