import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
function createRequestApp(name) { return createSSRApp({ render: () => h('h1', 'Hello ' + name) }) }
const first = await renderToString(createRequestApp('<Alice>'))
const second = await renderToString(createRequestApp('Bob'))
assert(first.includes('&lt;Alice&gt;'))
assert(second.includes('Bob'))
console.log(first)
