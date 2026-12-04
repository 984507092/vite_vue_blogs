import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const courseDirectory = fileURLToPath(new URL('../../../docs/view/learning/es6/', import.meta.url))
const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
if (!fs.existsSync(courseDirectory)) throw new Error('Author check requires the documentation repository')
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'es6-lessons-'))
const failures = []
let executed = 0
let projectExecuted = 0
try {
  for (const stage of fs.readdirSync(courseDirectory, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
    for (const filename of fs.readdirSync(path.join(courseDirectory, stage.name)).filter(name => name.endsWith('.md') && name !== 'index.md')) {
      const source = fs.readFileSync(path.join(courseDirectory, stage.name, filename), 'utf8')
      for (const [index, match] of [...source.matchAll(/^```js\r?\n([\s\S]*?)^```/gm)].entries()) {
        const target = path.join(temporary, 'lesson-' + executed + '.mjs')
        fs.writeFileSync(target, match[1])
        const result = spawnSync(process.execPath, [target], { encoding: 'utf8', timeout: 5000 })
        if (result.status !== 0) failures.push({ filename, index, error: result.stderr || result.error?.message })
        executed += 1
      }
      for (const [index, match] of [...source.matchAll(/^```text\r?\n(import [\s\S]*?)^```/gm)].entries()) {
        const result = spawnSync(process.execPath, ['--input-type=module'], { input: match[1], cwd: projectDirectory, encoding: 'utf8', timeout: 5000 })
        if (result.status !== 0) failures.push({ filename, projectIndex: index, error: result.stderr || result.error?.message })
        projectExecuted += 1
      }
    }
  }
} finally { fs.rmSync(temporary, { recursive: true, force: true }) }
console.log(JSON.stringify({ executed, projectExecuted, failures }, null, 2))
if (failures.length) process.exitCode = 1
