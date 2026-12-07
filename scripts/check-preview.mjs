import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const project = fileURLToPath(new URL('../', import.meta.url))
const dist = path.join(project, 'docs/.vitepress/dist')
assert.ok(process.argv[2], 'Usage: node scripts/check-preview.mjs http://127.0.0.1:4186/vite_vue_blogs/')
const base = new URL(process.argv[2])
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local preview URL')
assert.ok(base.pathname.endsWith('/'), 'Preview base URL must end with /')
const pageUrl = new URL('view/learning/es6/', base)
const response = await fetch(pageUrl, { signal: AbortSignal.timeout(15000), cache: 'no-store' })
assert.equal(response.status, 200, `Course page returned ${response.status}`)
const html = await response.text()
assert.ok(html.includes('ES6 与现代 JavaScript'), 'Expected current ES6 course page')
const targets = new Set()
for (const tag of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
  const text = tag[0]
  const isScript = /^<script\b/i.test(text)
  if (!isScript && !/rel=["'](?:modulepreload|stylesheet)["']/i.test(text)) continue
  const value = text.match(/(?:src|href)=["']([^"']+)["']/i)?.[1]
  if (!value) continue
  const target = new URL(value, pageUrl)
  if (target.origin === base.origin) targets.add(target.href)
}
assert.ok([...targets].some(target => /\/app\.[^/]+\.js(?:\?|$)/.test(target)), 'Client app entry missing from HTML')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const failures = []
for (const href of targets) {
  const target = new URL(href)
  const reply = await fetch(target, { signal: AbortSignal.timeout(15000), cache: 'no-store' })
  if (reply.status !== 200) { failures.push(`${target.pathname}: HTTP ${reply.status}`); continue }
  const type = reply.headers.get('content-type') || ''
  if (!/javascript|css/.test(type)) { failures.push(`${target.pathname}: unexpected MIME ${type}`); continue }
  const relative = decodeURIComponent(target.pathname.slice(base.pathname.length))
  const filename = path.resolve(dist, relative)
  if (!target.pathname.startsWith(base.pathname) || path.relative(dist, filename).startsWith('..') || !fs.existsSync(filename)) {
    failures.push(`${target.pathname}: no matching current build asset`)
    continue
  }
  if (sha(new Uint8Array(await reply.arrayBuffer())) !== sha(fs.readFileSync(filename))) failures.push(`${target.pathname}: served content differs from current build`)
}
assert.deepEqual(failures, [], `Preview resources are stale or unavailable. Restart docs:preview after rebuilding.\n${failures.join('\n')}`)
console.log(JSON.stringify({ url: pageUrl.href, checkedAssets: targets.size, currentBuildMatches: true, result: 'passed', scope: 'HTTP status, MIME and current source bytes; browser interaction still requires a separate check' }, null, 2))
