import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
const courseId = process.argv[2]
if (!/^[a-z][a-z0-9-]*$/.test(courseId ?? '')) throw new Error('Pass a course ID')
const courseDirectory = path.join(projectDirectory, 'docs/view/learning', courseId)
const stages = fs.readdirSync(courseDirectory, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => {
  const files = fs.readdirSync(path.join(courseDirectory, entry.name)).filter(filename => filename.endsWith('.md') && filename !== 'index.md').sort(new Intl.Collator('zh-CN', { numeric: true }).compare)
  return { id: entry.name, files: files.map(filename => ({ filename, title: fs.readFileSync(path.join(courseDirectory, entry.name, filename), 'utf8').match(/^# (.+)$/m)?.[1] ?? filename })) }
}).filter(stage => stage.files.length)
console.log(JSON.stringify(stages, null, 2))
