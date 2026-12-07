import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { backendDiagrams } from './principle-diagrams-backend.mjs'
import { frontendDiagrams } from './principle-diagrams-frontend.mjs'
import { extraDiagrams } from './principle-diagrams-extra.mjs'
import { buildDiagrams } from './principle-diagrams-build.mjs'
import { advancedEngineeringDiagrams } from './principle-diagrams-engineering-advanced.mjs'
import { nextjsDiagrams } from './principle-diagrams-nextjs.mjs'
import { es6ExpandedDiagrams } from './principle-diagrams-es6-expanded.mjs'
import { frontendExpandedDiagrams } from './principle-diagrams-frontend-expanded.mjs'
import { backendExpandedDiagrams } from './principle-diagrams-backend-expanded.mjs'
import { fullstackExpandedDiagrams, extendFullstackDocuments } from './principle-diagrams-fullstack-expanded.mjs'
import { nodeLogicDiagrams } from './principle-diagrams-fullstack-node-logic.mjs'
import { foundationLogicDiagrams, foundationLogicReuses } from './principle-diagrams-fullstack-foundations-logic.mjs'
import { dataLogicDiagrams, dataLogicReuses } from './principle-diagrams-fullstack-data-logic.mjs'
import { operationsLogicDiagrams, operationsLogicReuses } from './principle-diagrams-fullstack-operations-logic.mjs'
import { saasBusinessDiagrams } from './principle-diagrams-saas-business.mjs'
import { saasAuthDiagrams } from './principle-diagrams-saas-auth.mjs'
import { saasPythonDiagrams } from './principle-diagrams-saas-python.mjs'
import { saasHttpDiagrams } from './principle-diagrams-saas-http.mjs'
import { loginDiagrams } from './principle-diagrams-login.mjs'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
export const diagramGroups = [
  ['前端原理', frontendDiagrams],
  ['后端、AI 与运维原理', backendDiagrams],
  ['异步、引擎与装饰器补充', extraDiagrams],
  ['构建、编译与热更新原理', buildDiagrams],
  ['工程协作、优化与微前端原理', advancedEngineeringDiagrams],
  ['Next.js 全栈渲染与数据原理', nextjsDiagrams],
  ['ES6 与现代语言机制详解', es6ExpandedDiagrams],
  ['前端执行、源码与实现详解', frontendExpandedDiagrams],
  ['后端、AI 与执行系统详解', backendExpandedDiagrams],
  ['全栈数据、网络与一致性详解', fullstackExpandedDiagrams],
  ['全栈 Node.js 执行与资源图解', nodeLogicDiagrams],
  ['全栈基础、前端与服务机制图解', foundationLogicDiagrams],
  ['全栈数据库与任务机制图解', dataLogicDiagrams],
  ['全栈交付、架构与智能应用图解', operationsLogicDiagrams],
  ['SaaS 订单、租户与一致性图解', saasBusinessDiagrams],
  ['SaaS 认证、单点登录与权限图解', saasAuthDiagrams],
  ['Python SaaS 接口与事务图解', saasPythonDiagrams],
  ['Node 与 NestJS SaaS 接口图解', saasHttpDiagrams],
  ['第一个接口与登录流程', loginDiagrams],
]
export const diagrams = diagramGroups.flatMap(([, group]) => group)
extendFullstackDocuments(diagrams)
for (const mapping of [foundationLogicReuses, dataLogicReuses, operationsLogicReuses]) {
  for (const [id, docs] of Object.entries(mapping)) {
    const diagram = diagrams.find(item => item.id === id)
    assert.ok(diagram, `Unknown fullstack logic reuse: ${id}`)
    diagram.docs.push(...docs.filter(document => !diagram.docs.includes(document)))
  }
}
const documentLinks = JSON.parse(fs.readFileSync(new URL('./principle-diagram-document-links.json', import.meta.url), 'utf8'))
for (const [id, documents] of Object.entries(documentLinks)) {
  const diagram = diagrams.find(item => item.id === id)
  assert.ok(diagram, `Unknown diagram reuse: ${id}`)
  for (const document of documents) if (!diagram.docs.includes(document)) diagram.docs.push(document)
}
// Canonical Node lessons live beside Nest/Python. Old files only redirect.
for (const diagram of diagrams) {
  diagram.docs = [...new Set(diagram.docs.map(document => document.replace(
    /^(view\/learning\/fullstack\/04-后端服务开发\/)((?:0[1-9]|10)-[^/]+\.md)$/,
    (_match, prefix, filename) => `${prefix}10-NodeJS服务/${filename}`,
  )))];
  if (diagram.id === 'node-runtime') diagram.docs = diagram.docs.filter(document => document !== nodeLogicDiagrams[0].docs[0]);
  if (diagram.id === 'nest-provider-resolution') diagram.docs = diagram.docs.filter(document => document !== 'view/learning/fullstack/04-后端服务开发/10-NodeJS服务/03-分层与依赖注入.md');
  if (diagram.id === 'nest-listen') diagram.docs = diagram.docs.filter(document => document !== 'view/learning/fullstack/04-后端服务开发/12-Python服务/12-配置部署与关闭.md');
}
const diagramDirectory = path.join(projectDirectory, 'docs/public/principles')
const activeDiagrams = process.argv.includes('--fullstack-only')
  ? diagrams.filter(diagram => diagram.docs.some(document => document.startsWith('view/learning/fullstack/')))
  : diagrams
const nodeWidth = 350
const nodeHeight = 104
const columns = [70, 540]
const rowTop = row => 120 + row * 150
const escapeXml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character])

function textLines(value, maximum = 21) {
  const lines = ['']
  let width = 0
  for (const character of String(value)) {
    const characterWidth = /[\u3400-\u9fff\uff00-\uffef]/.test(character) ? 1 : 0.55
    if (width + characterWidth > maximum) { lines.push(''); width = 0 }
    lines[lines.length - 1] += character
    width += characterWidth
  }
  return lines
}

function nodeMarkup(node) {
  const label = textLines(node.label, 18)
  const detail = textLines(node.detail || '', 25)
  assert.ok(label.length <= 2 && detail.length <= 2, `${node.id}: simplify diagram labels`)
  const centerX = columns[node.column] + nodeWidth / 2
  const top = rowTop(node.row)
  const labels = label.map((line, index) => `<text class="label" x="${centerX}" y="${top + 29 + index * 24}">${escapeXml(line)}</text>`).join('')
  const details = detail.map((line, index) => `<text class="detail" x="${centerX}" y="${top + 60 + (label.length - 1) * 13 + index * 18}">${escapeXml(line)}</text>`).join('')
  return `<g><rect x="${columns[node.column]}" y="${top}" width="${nodeWidth}" height="${nodeHeight}" rx="10" class="node${node.tone === 'warn' ? ' warn' : ''}"/>${labels}${details}</g>`
}

function edgeMarkup(edge, nodes) {
  const source = nodes.get(edge.from)
  const target = nodes.get(edge.to)
  assert.ok(source && target, `Unknown edge ${edge.from} -> ${edge.to}`)
  const sourceX = columns[source.column]
  const targetX = columns[target.column]
  const sourceY = rowTop(source.row)
  const targetY = rowTop(target.row)
  let points
  let labelX
  let labelY
  let labelRotation = 0
  let labelAnchor = source.row === target.row ? 'middle' : 'start'
  if (source.column === target.column && target.row === source.row + 1) {
    points = [[sourceX + nodeWidth / 2, sourceY + nodeHeight], [targetX + nodeWidth / 2, targetY - 4]]
    labelX = points[0][0] + 12
    labelY = (points[0][1] + points[1][1]) / 2 + 4
  } else if (source.row === target.row && source.column !== target.column) {
    const toRight = target.column > source.column
    points = [[sourceX + (toRight ? nodeWidth : 0), sourceY + nodeHeight / 2], [targetX + (toRight ? -4 : nodeWidth + 4), targetY + nodeHeight / 2]]
    labelX = (points[0][0] + points[1][0]) / 2
    labelY = points[0][1] - 12
  } else if (source.column !== target.column) {
    const toRight = target.column > source.column
    const middleX = 480 + (edge.offset || 0)
    points = [[sourceX + (toRight ? nodeWidth : 0), sourceY + nodeHeight / 2], [middleX, sourceY + nodeHeight / 2], [middleX, targetY + nodeHeight / 2], [targetX + (toRight ? -4 : nodeWidth + 4), targetY + nodeHeight / 2]]
    labelX = 480
    labelAnchor = 'middle'
    labelY = (sourceY + targetY) / 2 + nodeHeight / 2 + (edge.labelOffset || 0)
  } else {
    const outsideX = source.column === 0 ? 35 : 925
    const sideX = sourceX + (source.column === 0 ? 0 : nodeWidth)
    points = [[sideX, sourceY + nodeHeight / 2], [outsideX, sourceY + nodeHeight / 2], [outsideX, targetY + nodeHeight / 2], [sideX + (source.column === 0 ? -4 : 4), targetY + nodeHeight / 2]]
    labelX = outsideX
    labelAnchor = 'middle'
    labelRotation = source.column === 0 ? -90 : 90
    labelY = (sourceY + targetY) / 2 + nodeHeight / 2
  }
  if (edge.labelPosition) {
    [labelX, labelY] = edge.labelPosition
    labelRotation = 0
    labelAnchor = source.row === target.row ? 'middle' : 'start'
  }
  const route = points.map((point, index) => `${index ? 'L' : 'M'} ${point[0]} ${point[1]}`).join(' ')
  const labelLines = edge.label ? textLines(edge.label, 8) : []
  const labelTop = labelY - (labelLines.length - 1) * 8
  const labelTransform = labelRotation ? ` transform="rotate(${labelRotation} ${labelX} ${labelY})"` : ''
  const labelMarkup = labelLines.length ? `<text class="edge-label" x="${labelX}" y="${labelTop}" text-anchor="${labelAnchor}"${labelTransform}>${labelLines.map((line, index) => `<tspan x="${labelX}" dy="${index ? 16 : 0}">${escapeXml(line)}</tspan>`).join('')}</text>` : ''
  return `<g><path d="${route}" class="edge${edge.dashed ? ' dashed' : ''}" marker-end="url(#arrow)"/>${labelMarkup}</g>`
}

export function renderDiagram(diagram) {
  assert.match(diagram.id, /^[a-z][a-z0-9-]+$/)
  assert.ok(diagram.reading && diagram.description && diagram.docs.length)
  const nodes = new Map(diagram.nodes.map(node => [node.id, node]))
  assert.equal(nodes.size, diagram.nodes.length, `${diagram.id}: duplicate nodes`)
  const positions = new Set()
  for (const node of diagram.nodes) {
    assert.ok([0, 1].includes(node.column) && Number.isInteger(node.row) && node.row >= 0 && node.row <= 5)
    const position = `${node.column}:${node.row}`
    assert.ok(!positions.has(position), `${diagram.id}: overlapping nodes`)
    positions.add(position)
  }
  for (const document of diagram.docs) assert.ok(fs.existsSync(path.join(projectDirectory, 'docs', document)), `${diagram.id}: document missing ${document}`)
  const lastRow = Math.max(...diagram.nodes.map(node => node.row))
  const noteLines = (diagram.notes || []).flatMap(note => textLines(note, 53))
  const noteTop = rowTop(lastRow) + nodeHeight + 62
  const height = noteTop + noteLines.length * 25 + 28
  const notes = noteLines.map((note, index) => `<text class="note" x="70" y="${noteTop + index * 25}">${escapeXml(note)}</text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="${height}" viewBox="0 0 960 ${height}" role="img" aria-labelledby="diagram-title diagram-description"><title id="diagram-title">${escapeXml(diagram.title)}</title><desc id="diagram-description">${escapeXml(diagram.description)} ${escapeXml(diagram.reading)}</desc><defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 1 1 L 9 5 L 1 9 Z" fill="#456b5a"/></marker></defs><style>text{font-family:'Microsoft YaHei','PingFang SC',sans-serif;fill:#263c31}.title{font-size:25px;font-weight:600}.subtitle{font-size:15px;fill:#50685a}.label{font-size:19px;font-weight:600;text-anchor:middle}.detail{font-size:14px;text-anchor:middle;fill:#50685a}.node{fill:#edf4ed;stroke:#93b09a;stroke-width:1.5}.warn{fill:#fff3e7;stroke:#c5a071}.edge{fill:none;stroke:#456b5a;stroke-width:2}.dashed{stroke-dasharray:7 5}.edge-label{font-size:13px;paint-order:stroke;stroke:#f8fbf8;stroke-width:5;stroke-linejoin:round}.note{font-size:15px;fill:#50685a}</style><rect width="960" height="${height}" fill="#f8fbf8"/><text class="title" x="70" y="42">${escapeXml(diagram.title)}</text><text class="subtitle" x="70" y="73">${escapeXml(diagram.description)}</text>${diagram.edges.map(edge => edgeMarkup(edge, nodes)).join('')}${diagram.nodes.map(nodeMarkup).join('')}${notes}</svg>\n`
}

function filePatch(filename, updated) {
  if (!fs.existsSync(filename)) return `*** Add File: ${filename}\n${updated.split(/\r?\n/).map(line => `+${line}`).join('\n')}\n`
  const originalLines = fs.readFileSync(filename, 'utf8').split(/\r?\n/)
  const updatedLines = updated.split(/\r?\n/)
  if (originalLines.join('\n') === updatedLines.join('\n')) return ''
  let prefix = 0
  while (prefix < originalLines.length && originalLines[prefix] === updatedLines[prefix]) prefix += 1
  let suffix = 0
  while (suffix < originalLines.length - prefix && originalLines[originalLines.length - suffix - 1] === updatedLines[updatedLines.length - suffix - 1]) suffix += 1
  const removed = originalLines.slice(prefix, originalLines.length - suffix).map(line => `-${line}`)
  const added = updatedLines.slice(prefix, updatedLines.length - suffix).map(line => `+${line}`)
  const context = prefix ? ` ${originalLines[prefix - 1]}\n` : ''
  return `*** Update File: ${filename}\n@@\n${context}${[...removed, ...added].join('\n')}\n`
}

const isEntryPoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isEntryPoint) {
if (process.argv.includes('--patch-atlas') || process.argv.includes('--write-atlas')) {
  const sections = diagramGroups
  const content = ['---', 'title: 原理图谱', 'description: 从执行过程、状态和数据流理解前后端机制，回到独立知识点运行验证。', '---', '', '# 原理图谱', '', '先看图中的输入、执行者、状态变化与失败出口，再进入对应文章运行代码。实线表示当前图的主要关系，虚线表示条件路径或跨边界通知；每张图的说明会限定箭头含义。图是简化模型，不能代替正文中的版本、权限和资源清理边界。', '', '[完整学习路线](./学习路线.md)', '']
  for (const [title, group] of sections) {
    content.push(`## ${title}`, '')
    for (const diagram of group) {
      const links = diagram.docs.map((document, index) => `[知识点 ${index + 1}](${encodeURI(`/${document}`)})`).join(' · ')
      content.push(`### ${diagram.title}`, '', `<MechanismDiagram id="${diagram.id}" title="${diagram.title}" />`, '', diagram.reading, '', links, '')
    }
  }
  const filename = path.join(projectDirectory, 'docs/view/原理图谱.md')
  if (process.argv.includes('--write-atlas')) {
    fs.writeFileSync(filename, content.join('\n'))
    console.log(JSON.stringify({ atlasDiagrams: diagrams.length, result: 'written' }))
  } else {
    const patch = filePatch(filename, content.join('\n'))
    process.stdout.write(patch ? `*** Begin Patch\n${patch}*** End Patch\n` : '')
  }
} else if (process.argv.includes('--patch-docs') || process.argv.includes('--write-docs')) {
  const mode = process.argv.includes('--write-docs') ? '--write-docs' : '--patch-docs'
  const nextArgument = process.argv[process.argv.indexOf(mode) + 1]
  const requestedId = nextArgument && !nextArgument.startsWith('--') ? nextArgument : undefined
  const fullstackOnly = process.argv.includes('--fullstack-only')
  const chosenDiagrams = diagrams.filter(diagram => !requestedId || diagram.id === requestedId)
  assert.ok(chosenDiagrams.length, 'Unknown diagram id')
  const changes = new Map()
  for (const diagram of chosenDiagrams) {
    for (const document of diagram.docs) {
      if (fullstackOnly && !document.startsWith('view/learning/fullstack/')) continue
      const filename = path.join(projectDirectory, 'docs', document)
      const original = fs.readFileSync(filename, 'utf8')
      const current = changes.get(filename) || original
      if (current.includes(`id="${diagram.id}"`)) {
        const componentPosition = current.indexOf(`id="${diagram.id}"`)
        const readingPosition = current.indexOf('**读图：**', componentPosition)
        assert.ok(readingPosition >= 0, `${document}: diagram reading required`)
        const readingEnd = current.indexOf('\n', readingPosition)
        const updated = current.slice(0, readingPosition) + `**读图：** ${diagram.reading}` + current.slice(readingEnd < 0 ? current.length : readingEnd)
        if (updated !== current) changes.set(filename, updated)
        continue
      }
      const heading = current.match(/^# .+$/m)?.[0]
      assert.ok(heading, `${document}: H1 required`)
      const block = `\n\n<MechanismDiagram id="${diagram.id}" title="${diagram.title}" />\n\n**读图：** ${diagram.reading}`
      if (diagram.section) {
        const start = current.indexOf(diagram.section)
        assert.ok(start >= 0, `${document}: diagram section missing ${diagram.section}`)
        if (diagram.placement === 'end') {
          const next = current.indexOf('\n## ', start + diagram.section.length)
          const insertion = next < 0 ? current.length : next
          changes.set(filename, current.slice(0, insertion).trimEnd() + block + '\n\n' + current.slice(insertion).trimStart())
        } else changes.set(filename, current.replace(diagram.section, diagram.section + block))
      } else changes.set(filename, current.replace(heading, heading + block))
    }
  }
  if (mode === '--write-docs') {
    for (const [filename, updated] of changes) fs.writeFileSync(filename, updated)
    console.log(JSON.stringify({ updatedPages: changes.size, scope: fullstackOnly ? 'fullstack' : 'all' }))
  } else {
    const patches = [...changes].map(([filename, updated]) => filePatch(filename, updated))
    process.stdout.write(patches.length ? `*** Begin Patch\n${patches.join('')}*** End Patch\n` : '')
  }
} else if (process.argv.includes('--check')) {
  const seenIds = new Set()
  for (const diagram of activeDiagrams) {
    assert.ok(!seenIds.has(diagram.id), `Duplicate diagram ${diagram.id}`)
    seenIds.add(diagram.id)
    assert.equal(fs.readFileSync(path.join(diagramDirectory, `${diagram.id}.svg`), 'utf8'), renderDiagram(diagram), `${diagram.id}: regenerate SVG`)
    for (const document of diagram.docs) {
      if (process.argv.includes('--fullstack-only') && !document.startsWith('view/learning/fullstack/')) continue
      const source = fs.readFileSync(path.join(projectDirectory, 'docs', document), 'utf8')
      assert.ok(source.includes(`id="${diagram.id}"`), `${diagram.id}: not embedded in ${document}`)
      assert.ok(source.includes(`**读图：** ${diagram.reading}`), `${diagram.id}: reading out of sync in ${document}`)
    }
  }
  console.log(JSON.stringify({ diagrams: activeDiagrams.length, embeddedReferences: activeDiagrams.reduce((total, diagram) => total + diagram.docs.filter(document => !process.argv.includes('--fullstack-only') || document.startsWith('view/learning/fullstack/')).length, 0), result: 'passed' }))
} else if (process.argv.includes('--write')) {
  fs.mkdirSync(diagramDirectory, { recursive: true })
  for (const diagram of activeDiagrams) fs.writeFileSync(path.join(diagramDirectory, `${diagram.id}.svg`), renderDiagram(diagram))
  console.log(`Generated ${activeDiagrams.length} SVG mechanism diagrams.`)
}
}
