import fs from 'node:fs'
import path from 'node:path'
import { renderPage } from '../apps/render/src/server.js'
const manifest = JSON.parse(fs.readFileSync('apps/render/dist/.vite/manifest.json', 'utf8'))
const clientAsset = `/render/${manifest['src/client.js'].file}`
const pages = [{ slug: 'intro', title: '构建时的工程化页面', count: 0, source: '固定构建数据 v1' }]
fs.mkdirSync('apps/render/dist/ssg', { recursive: true })
for (const page of pages) fs.writeFileSync(path.join('apps/render/dist/ssg', page.slug + '.html'), await renderPage(page, clientAsset))
console.log('SSG wrote intro.html with matching hydration data')
