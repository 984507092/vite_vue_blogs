import assert from 'node:assert/strict'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
let created = 0
const Counter = defineComponent({ setup() { created++; const count = ref(1); return () => h('span', String(count.value)) } })
const app = createSSRApp({ render: () => h('main', [h(Counter), h(Counter)]) })
const html = await renderToString(app)
assert.equal(created, 2)
assert.equal((html.match(/<span>1<\/span>/g) ?? []).length, 2)
console.log(created, html)
