import assert from 'node:assert/strict'
import { readonly, ref } from 'vue'
function useCounter(initial = 0) {
    const count = ref(initial)
    function increment() { count.value += 1 }
    function reset() { count.value = initial }
    return { count: readonly(count), increment, reset }
}
const first = useCounter(1)
const second = useCounter(10)
first.increment()
assert.equal(first.count.value, 2)
assert.equal(second.count.value, 10)
first.reset()
console.log(first.count.value, second.count.value)
