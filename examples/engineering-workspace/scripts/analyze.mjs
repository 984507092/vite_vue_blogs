import fs from 'node:fs'
import { gzipSync } from 'node:zlib'
const manifest = JSON.parse(fs.readFileSync('apps/host/dist/.vite/manifest.json', 'utf8'))
const chunks = Object.entries(manifest).map(([source, item]) => {
  const bytes = fs.readFileSync('apps/host/dist/' + item.file)
  return { source, file: item.file, rawBytes: bytes.length, gzipBytes: gzipSync(bytes).length, imports: item.imports ?? [], dynamicImports: item.dynamicImports ?? [], isDynamicEntry: item.isDynamicEntry ?? false }
})
console.log(JSON.stringify({ tool: 'Vite manifest + gzip byte observation', chunks }, null, 2))
