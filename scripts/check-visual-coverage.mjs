import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { diagrams } from './build-principle-diagrams.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const docsRoot = path.join(root, 'docs')
const selectedCourse = process.argv.find(value => value.startsWith('--course='))?.slice('--course='.length)
if (selectedCourse) assert.match(selectedCourse, /^[a-z][a-z0-9-]*$/, 'Use a registered course directory name')
const selectedPrefix = selectedCourse ? `view/learning/${selectedCourse}/` : null
const auditSources = ['es6', 'frontend', 'backend', 'fullstack', 'site', 'saas-business', 'saas-auth', 'saas-python', 'saas-http', 'computer', 'concurrent-additions', 'login-business', 'login-http', 'login-python', 'three-routers'].map(group => path.join(root, `.design/visual-audit-${group}.json`))
const normalize = value => value.replaceAll('\\', '/').replace(/^docs\//, '')
const files = []
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ['.vitepress', 'public', 'node_modules'].includes(entry.name)) continue
    const filename = path.join(directory, entry.name)
    if (entry.isDirectory()) walk(filename)
    else if (entry.isFile() && entry.name.endsWith('.md')) files.push(filename)
  }
}
walk(selectedCourse ? path.join(docsRoot, 'view/learning', selectedCourse) : docsRoot)
const reviews = new Map()
for (const source of auditSources) {
  const data = JSON.parse(fs.readFileSync(source, 'utf8'))
  const rows = Array.isArray(data) ? data : data.files || data.pages || data.articles || data.entries
  assert.ok(Array.isArray(rows), `${source}: expected review array`)
  for (const row of rows) {
    const document = normalize(row.path)
    if (selectedPrefix && !document.startsWith(selectedPrefix)) continue
    assert.ok(!reviews.has(document), `${document}: duplicate review ownership`)
    assert.ok(['diagram', 'existing-visual', 'code-or-table', 'index'].includes(row.decision), `${document}: unknown visual decision`)
    assert.ok(typeof row.reason === 'string' && row.reason.length >= 12, `${document}: explain the teaching decision`)
    reviews.set(document, { ...row, path: document })
  }
}
const byId = new Map(diagrams.map(diagram => [diagram.id, diagram]))
const currentFiles = new Set(files.map(file => normalize(path.relative(docsRoot, file))))
const obsolete = [...reviews.keys()].filter(file => !currentFiles.has(file))
assert.deepEqual(obsolete, [], 'Reviews must refer to current files')
const missing = [...currentFiles].filter(file => !reviews.has(file))
assert.deepEqual(missing, [], 'Every current Markdown file requires a visual review')
const rows = []
const counts = {}
for (const filename of files.sort()) {
  const document = normalize(path.relative(docsRoot, filename))
  const source = fs.readFileSync(filename, 'utf8')
  const review = reviews.get(document)
  const embeddedIds = [...source.matchAll(/<MechanismDiagram\s+[^>]*id="([^"]+)"/g)].map(match => match[1])
  const actualIds = [...new Set(embeddedIds)]
  assert.equal(actualIds.length, embeddedIds.length, `${document}: duplicate mechanism figure`)
  for (const id of actualIds) assert.ok(byId.has(id), `${document}: embedded diagram ${id} has no maintained definition`)
  const requestedIds = review.diagramIds || []
  for (const id of requestedIds) {
    assert.ok(byId.has(id), `${document}: unknown reviewed diagram ${id}`)
    assert.ok(actualIds.includes(id), `${document}: reviewed diagram ${id} is not embedded`)
    assert.ok(byId.get(id).docs.includes(document) || document === 'view/原理图谱.md', `${document}: diagram ${id} lacks a maintained document mapping`)
  }
  if (review.decision === 'diagram') assert.ok(requestedIds.length > 0, `${document}: diagram decision requires ids`)
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---/, '').replace(/^\s*(```|~~~)[^\r\n]*\r?\n[\s\S]*?^\s*\1\s*$/gm, '')
  const imageTargets = [...body.matchAll(/!\[[^\]]*\]\(([^\n]+?)\)|<img\b[^>]*\bsrc=["']([^"']+)["']/g)].map(match => match[1] || match[2])
  if (review.decision === 'existing-visual') assert.ok(actualIds.length || imageTargets.length, `${document}: no existing visible image/diagram found`)
  counts[review.decision] = (counts[review.decision] || 0) + 1
  rows.push({ ...review, diagramIds: [...new Set([...requestedIds, ...actualIds])], imageTargets,
    sha256: createHash('sha256').update(source).digest('hex'),
    title: source.match(/^# (.+)$/m)?.[1] || source.match(/^title:\s*(.+)$/m)?.[1] || path.basename(filename),
  })
}
const report = { date: '2026-12-07', scope: selectedPrefix ? `docs/${selectedPrefix}**/*.md` : 'docs/**/*.md excluding .vitepress, public and node_modules',
  method: 'Full-text inventory and per-file teaching decisions, followed by targeted mechanism authoring and review; a structural record is not a claim of exhaustive technical proof.',
  totalPages: files.length, counts, diagrams: diagrams.length,
  embeddedPages: rows.filter(row => row.diagramIds.length).length,
  files: rows,
}
const reportBase = selectedCourse ? path.join(root, `.design/visual-coverage-${selectedCourse}`) : path.join(root, 'visual-coverage-review')
if (process.argv.includes('--write')) {
  fs.writeFileSync(`${reportBase}.json`, JSON.stringify(report, null, 2) + '\n')
  const summary = [selectedCourse ? `# ${selectedCourse} 图解复审清单` : '# 全站图解复审清单', '', '日期：2026-12-07。逐文件清点正文、代码和既有图片，再按需要补机制图；索引、直接 API 查询与纯命令操作不机械配图。结构扫描和图文审查不等同于每项外部系统均已实际运行。', '',
    `当前范围 ${report.totalPages} 个 Markdown；本地图定义 ${report.diagrams} 张，${report.embeddedPages} 页使用机制图。`, '',
    '| 文件 | 决策 | 说明 |', '| --- | --- | --- |']
  const labels = { diagram: '机制图', 'existing-visual': '既有图', 'code-or-table': '代码/表格', index: '索引/入口' }
  for (const row of rows) summary.push(`| [${row.path}](${selectedCourse ? '../' : './'}docs/${encodeURI(row.path)}) | ${labels[row.decision]} | ${row.reason.replaceAll('|', '／').replaceAll('\n', ' ')} |`)
  fs.writeFileSync(`${reportBase}.md`, summary.join('\n') + '\n')
} else {
  const saved = JSON.parse(fs.readFileSync(`${reportBase}.json`, 'utf8'))
  assert.deepEqual(saved, report, 'Visual review evidence is stale; review changed content before refreshing the report')
}
console.log(JSON.stringify({ totalPages: report.totalPages, counts, diagrams: report.diagrams, embeddedPages: report.embeddedPages, result: 'passed' }, null, 2))
