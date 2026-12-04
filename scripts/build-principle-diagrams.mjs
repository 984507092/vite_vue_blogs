import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { backendDiagrams } from './principle-diagrams-backend.mjs'
import { frontendDiagrams } from './principle-diagrams-frontend.mjs'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
export const diagrams = [...frontendDiagrams, ...backendDiagrams]
const diagramDirectory = path.join(projectDirectory, 'docs/public/principles')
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
    labelX = middleX + 10
    labelY = (sourceY + targetY) / 2 + nodeHeight / 2
  } else {
    const outsideX = source.column === 0 ? 35 : 925
    const sideX = sourceX + (source.column === 0 ? 0 : nodeWidth)
    points = [[sideX, sourceY + nodeHeight / 2], [outsideX, sourceY + nodeHeight / 2], [outsideX, targetY + nodeHeight / 2], [sideX + (source.column === 0 ? -4 : 4), targetY + nodeHeight / 2]]
    labelX = outsideX + (source.column === 0 ? 8 : -8)
    labelY = (sourceY + targetY) / 2 + nodeHeight / 2
  }
  const route = points.map((point, index) => `${index ? 'L' : 'M'} ${point[0]} ${point[1]}`).join(' ')
  return `<g><path d="${route}" class="edge${edge.dashed ? ' dashed' : ''}" marker-end="url(#arrow)"/>${edge.label ? `<text class="edge-label" x="${labelX}" y="${labelY}" text-anchor="${source.row === target.row ? 'middle' : 'start'}">${escapeXml(edge.label)}</text>` : ''}</g>`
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

if (process.argv.includes('--patch-docs')) {
  const requestedId = process.argv[process.argv.indexOf('--patch-docs') + 1]
  const chosenDiagrams = diagrams.filter(diagram => !requestedId || diagram.id === requestedId)
  assert.ok(chosenDiagrams.length, 'Unknown diagram id')
  const changes = new Map()
  for (const diagram of chosenDiagrams) {
    for (const document of diagram.docs) {
      const filename = path.join(projectDirectory, 'docs', document)
      const original = fs.readFileSync(filename, 'utf8')
      if (original.includes(`id="${diagram.id}"`)) continue
      const current = changes.get(filename) || original
      const heading = current.match(/^# .+$/m)?.[0]
      assert.ok(heading, `${document}: H1 required`)
      const block = `\n\n<MechanismDiagram id="${diagram.id}" title="${diagram.title}" />\n\n**读图：**${diagram.reading}`
      changes.set(filename, current.replace(heading, heading + block))
    }
  }
  const patches = [...changes].map(([filename, updated]) => {
    const originalLines = fs.readFileSync(filename, 'utf8').split(/\r?\n/)
    const updatedLines = updated.split(/\r?\n/)
    const headingIndex = originalLines.findIndex(line => /^# /u.test(line))
    const addedCount = updatedLines.length - originalLines.length
    const addedLines = updatedLines.slice(headingIndex + 1, headingIndex + 1 + addedCount)
    return `*** Update File: ${filename}\n@@\n ${originalLines[headingIndex]}\n${addedLines.map(line => `+${line}`).join('\n')}\n`
  })
  process.stdout.write(patches.length ? `*** Begin Patch\n${patches.join('')}*** End Patch\n` : '')
} else if (process.argv.includes('--check')) {
  const seenIds = new Set()
  for (const diagram of diagrams) {
    assert.ok(!seenIds.has(diagram.id), `Duplicate diagram ${diagram.id}`)
    seenIds.add(diagram.id)
    assert.equal(fs.readFileSync(path.join(diagramDirectory, `${diagram.id}.svg`), 'utf8'), renderDiagram(diagram), `${diagram.id}: regenerate SVG`)
    for (const document of diagram.docs) assert.ok(fs.readFileSync(path.join(projectDirectory, 'docs', document), 'utf8').includes(`id="${diagram.id}"`), `${diagram.id}: not embedded in ${document}`)
  }
  console.log(JSON.stringify({ diagrams: diagrams.length, embeddedReferences: diagrams.reduce((total, diagram) => total + diagram.docs.length, 0), result: 'passed' }))
} else if (process.argv.includes('--write')) {
  fs.mkdirSync(diagramDirectory, { recursive: true })
  for (const diagram of diagrams) fs.writeFileSync(path.join(diagramDirectory, `${diagram.id}.svg`), renderDiagram(diagram))
  console.log(`Generated ${diagrams.length} SVG mechanism diagrams.`)
}
