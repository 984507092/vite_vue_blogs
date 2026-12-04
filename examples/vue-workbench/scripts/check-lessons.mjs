import fs from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { compileScript, compileStyle, compileTemplate, parse } from '@vue/compiler-sfc'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const directory = path.join(root, 'lessons')
const files = (await fs.readdir(directory)).filter(filename => /^lesson_\d+\.(vue|mjs|ts)$/.test(filename)).sort()
const failures = []
const counts = { sfc: 0, node: 0, typescript: 0 }
for (const [index, filename] of files.entries()) {
  const full = path.join(directory, filename)
  const source = await fs.readFile(full, 'utf8')
  try {
    if (filename.endsWith('.vue')) {
      const parsed = parse(source, { filename: full })
      if (parsed.errors.length) throw new Error(parsed.errors.map(String).join('\n'))
      const descriptor = parsed.descriptor
      const script = descriptor.script || descriptor.scriptSetup ? compileScript(descriptor, { id: 'lesson-' + index }) : null
      if (descriptor.template) {
        const template = compileTemplate({ filename: full, source: descriptor.template.content, id: 'lesson-' + index, compilerOptions: { bindingMetadata: script?.bindings } })
        if (template.errors.length) throw new Error(template.errors.map(String).join('\n'))
      }
      for (const style of descriptor.styles) {
        const result = compileStyle({ filename: full, source: style.content, id: 'lesson-' + index, scoped: style.scoped })
        if (result.errors.length) throw new Error(result.errors.map(String).join('\n'))
      }
      if (script) {
        const result = ts.transpileModule(script.content, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, reportDiagnostics: true, fileName: filename + '.ts' })
        if (result.diagnostics?.some(item => item.category === ts.DiagnosticCategory.Error)) throw new Error('TypeScript transpile diagnostics')
      }
      counts.sfc++
    } else if (filename.endsWith('.ts')) {
      const result = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, reportDiagnostics: true })
      if (result.diagnostics?.some(item => item.category === ts.DiagnosticCategory.Error)) throw new Error('TypeScript transpile diagnostics')
      counts.typescript++
    } else {
      const result = spawnSync(process.execPath, [full], { cwd: root, encoding: 'utf8', timeout: 10000, windowsHide: true })
      if (result.status !== 0) throw new Error(result.stderr || result.stdout || String(result.error))
      if (!result.stdout.trim()) throw new Error('No observable output')
      counts.node++
    }
  } catch (error) { failures.push({ filename, error: String(error) }) }
}
console.log(JSON.stringify({ total: files.length, counts, failures }, null, 2))
if (files.length !== 65 || failures.length) process.exitCode = 1
