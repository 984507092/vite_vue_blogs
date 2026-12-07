import fs from 'node:fs'
import path from 'node:path'
const root = process.cwd()
const units = ['packages', 'apps'].flatMap(group => fs.readdirSync(group).map(name => ({ directory: path.join(group, name), manifest: JSON.parse(fs.readFileSync(path.join(group, name, 'package.json'), 'utf8')) })))
const names = new Set(units.map(unit => unit.manifest.name))
const failures = []
function walk(directory) {
  if (!fs.existsSync(directory)) return []
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)])
}
for (const unit of units) {
  const allowed = new Set(Object.keys({ ...unit.manifest.dependencies, ...unit.manifest.devDependencies }))
  for (const file of walk(path.join(unit.directory, 'src')).filter(file => /\.[cm]?js$/.test(file))) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(/(?:from\s+|import\s*)['"]([^'"]+)['"]/g)) {
      const specifier = match[1]
      if (specifier.startsWith('@eng/')) {
        const name = specifier.split('/').slice(0, 2).join('/')
        if (!names.has(name) || !allowed.has(name)) failures.push(`${file}: undeclared ${name}`)
      } else if (specifier.startsWith('.')) {
        const resolved = path.resolve(path.dirname(file), specifier)
        if (!resolved.startsWith(path.resolve(unit.directory) + path.sep)) failures.push(`${file}: relative import escapes package`)
      }
    }
  }
}
if (failures.length) throw new Error(failures.join('\n'))
console.log(JSON.stringify({ root, packages: units.map(unit => ({ name: unit.manifest.name, dependencies: Object.keys(unit.manifest.dependencies ?? {}) })), result: 'passed' }, null, 2))
