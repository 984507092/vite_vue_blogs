import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const docsDirectory = fileURLToPath(new URL('../', import.meta.url))

export function readArticlePages(sources) {
  function walk(directory) {
    if (!fs.existsSync(directory)) return []
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
      const entryPath = path.join(directory, entry.name)
      if (entry.isDirectory()) return walk(entryPath)
      if (!entry.isFile() || !entry.name.endsWith('.md')) return []
      return [{
        url: `/${path.relative(docsDirectory, entryPath).replace(/\\/g, '/')}`,
        src: fs.readFileSync(entryPath, 'utf8'),
      }]
    })
  }
  return sources.flatMap(source => walk(path.join(docsDirectory, source.directory)))
}
