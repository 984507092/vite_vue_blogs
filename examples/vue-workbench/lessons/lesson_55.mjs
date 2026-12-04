import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createSSRApp, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
const directory = await mkdtemp(join(tmpdir(), 'vue-ssg-'))
try {
  for (const slug of ['intro', 'tools']) { const body = await renderToString(createSSRApp({ render: () => h('main', [h('h1', slug)]) })); await writeFile(join(directory, slug + '.html'), '<!doctype html>' + body) }
  assert((await readFile(join(directory, 'intro.html'), 'utf8')).includes('<h1>intro</h1>'))
  console.log('2 static pages generated')
} finally { await rm(directory, { recursive: true }) }
