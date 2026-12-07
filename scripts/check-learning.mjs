import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMarkdownRenderer } from 'vitepress'
import { parse as parseVue } from 'vue/compiler-sfc'
import { articleSources, buildArticleCatalog } from '../docs/common/article-metadata.mjs'
import { readArticlePages } from '../docs/common/content-files.mjs'
import sidebar from '../docs/.vitepress/plugin/sidebar_blog.js'
import { isListedArticle, normalizeArticleId } from '../docs/common/article-metadata.mjs'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
const docsDirectory = path.join(projectDirectory, 'docs')
const markdown = await createMarkdownRenderer(docsDirectory, { lineNumbers: false }, '/vite_vue_blogs/')
const catalog = buildArticleCatalog(readArticlePages(articleSources))
const requestedCourses = process.argv.slice(2)
const checkedCourses = catalog.courses.filter(course => !requestedCourses.length || requestedCourses.includes(course.id))
for (const courseId of requestedCourses) assert.ok(catalog.courses.some(course => course.id === courseId), `Unknown course: ${courseId}`)
const failures = []
let localLinks = 0
let mechanismDiagrams = 0

function checkLocalTarget(target, sourceFile) {
  if (!target || target.startsWith('#') || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return
  let cleanTarget = target.split(/[?#]/)[0]
  try { cleanTarget = decodeURIComponent(cleanTarget) } catch { return }
  cleanTarget = cleanTarget.replace(/^\/vite_vue_blogs\//, '/')
  const resolved = cleanTarget.startsWith('/')
    ? path.join(docsDirectory, cleanTarget.slice(1))
    : path.resolve(path.dirname(sourceFile), cleanTarget)
  const withoutHtml = resolved.replace(/\.html$/, '.md')
  const assetPath = path.relative(docsDirectory, resolved)
  const publicAsset = assetPath.startsWith('..') ? null : path.join(docsDirectory, 'public', assetPath)
  const candidates = [resolved, withoutHtml, `${resolved}.md`, path.join(resolved, 'index.md'), path.join(resolved, 'README.md'), publicAsset].filter(Boolean)
  if (!candidates.some(candidate => fs.existsSync(candidate))) {
    failures.push(`${path.relative(projectDirectory, sourceFile)} -> ${target}`)
  }
  localLinks += 1
}

function checkTokens(tokens, sourceFile) {
  for (const token of tokens) {
    if (token.type === 'text') {
      for (const match of token.content.matchAll(/\]\(([^()<>\n]* [^()<>\n]*\.md)\)/g)) {
        failures.push(`${path.relative(projectDirectory, sourceFile)}: unparsed Markdown link ${match[1]}; wrap destinations containing spaces in <...>`)
      }
    }
    if (token.type === 'link_open') {
      const target = token.attrGet('href')
      if (/^(?:[a-z][a-z\d+.-]*:)?\/\/localhost:/i.test(target || '')) {
        const pathname = new URL(target, 'http://localhost').pathname
        if (!path.posix.extname(pathname) || /\.(?:html|md)$/i.test(pathname)) {
          failures.push(`${path.relative(projectDirectory, sourceFile)}: localhost example rendered as a page link ${target}; use inline code for teaching addresses`)
        }
      }
      checkLocalTarget(target, sourceFile)
    }
    if (token.type === 'image') checkLocalTarget(token.attrGet('src'), sourceFile)
    if (token.type === 'html_inline' || token.type === 'html_block') {
      const renderedHtml = token.content.replace(/<!--[\s\S]*?-->/g, '')
      for (const match of renderedHtml.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) checkLocalTarget(match[1], sourceFile)
    }
    if (token.children) checkTokens(token.children, sourceFile)
  }
}

function checkDiagramAssets(source, sourceFile) {
  const prose = source.replace(/^\s*```[^\r\n]*\r?\n[\s\S]*?^\s*```\s*$/gm, '')
  for (const match of prose.matchAll(/<MechanismDiagram\s+[^>]*id="([a-z][a-z0-9-]+)"[^>]*\/>/g)) {
    const diagramPath = path.join(docsDirectory, 'public/principles', `${match[1]}.svg`)
    if (!fs.existsSync(diagramPath)) failures.push(`${path.relative(projectDirectory, sourceFile)}: missing diagram ${match[1]}`)
    mechanismDiagrams += 1
  }
}

function flattenLinks(groups) {
  return groups.flatMap(group => [group.link, ...(group.items ? flattenLinks(group.items) : [])]).filter(Boolean)
}

const sidebarLinks = new Set(flattenLinks(sidebar['/view/']))
assert.equal(normalizeArticleId('/view/learning/python/'), 'view/learning/python/index')
assert.equal(isListedArticle('/view/learning/python/'), false, 'VitePress directory index URLs must not become lessons')
assert.equal(new Set(catalog.articles.map(article => article.url)).size, catalog.articles.length, 'Article URLs must be unique')

for (const course of checkedCourses) {
  const courseDirectory = path.join(docsDirectory, course.directory)
  assert.ok(fs.existsSync(path.join(courseDirectory, 'index.md')), `${course.id}: route index missing`)
  for (const resource of course.resources || []) {
    assert.equal(new URL(resource.url).protocol, 'https:', `${course.id}: reference links must use HTTPS`)
    assert.ok(resource.title && resource.kind, `${course.id}: reference link needs a readable title and source kind`)
    assert.ok(fs.readFileSync(path.join(courseDirectory, 'index.md'), 'utf8').includes(resource.url), `${course.id}: reference link missing from course overview`)
  }
  assert.ok(course.count > 0, `${course.id}: no lessons`)
  assert.ok(course.stages.length >= 3, `${course.id}: expected staged lessons`)
  if (course.foundationUrl) {
    assert.equal(course.stages[1]?.id, course.foundationStage, `${course.id}: fundamentals must follow setup, before advanced projects`)
    assert.ok(sidebarLinks.has(course.foundationUrl), `${course.id}: foundation stage missing from sidebar`)
  }
  for (const concept of course.concepts || []) {
    if (!concept.url) failures.push(`${course.id}: independent lesson missing for ${concept.title}`)
    else if (!catalog.articles.some(article => article.url === concept.url) || !sidebarLinks.has(concept.url)) failures.push(`${course.id}: concept target missing from catalog or sidebar for ${concept.title}`)
  }
  const conceptUrls = (course.concepts || []).map(concept => concept.url).filter(Boolean)
  if (new Set(conceptUrls).size !== conceptUrls.length) failures.push(`${course.id}: named concepts must have separate lesson files`)
  for (const stage of course.stages) {
    assert.ok(fs.existsSync(path.join(courseDirectory, stage.id, 'index.md')), `${course.id}/${stage.id}: phase index missing`)
    for (const article of stage.articles) {
      const filename = path.join(docsDirectory, `${article.id}.md`)
      const source = fs.readFileSync(filename, 'utf8')
      assert.ok(sidebarLinks.has(article.url), `${article.id}: missing from sidebar`)
      assert.ok(markdown.parse(source, {}).some(token => token.type === 'heading_open' && token.tag === 'h1'), `${article.id}: missing H1`)
      assert.ok(source.length >= 400, `${article.id}: content too short`)
      if (!/\d/.test(stage.id)) failures.push(`${article.id}: phase directory needs a sequence number`)
    }
  }
  function walk(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filename = path.join(directory, entry.name)
      if (entry.isDirectory()) walk(filename)
      else if (entry.isFile() && entry.name.endsWith('.md')) {
        const source = fs.readFileSync(filename, 'utf8')
        checkDiagramAssets(source, filename)
        checkTokens(markdown.parse(source, {}), filename)
        const html = markdown.render(source, { path: filename, relativePath: path.relative(docsDirectory, filename), frontmatter: {}, sfcBlocks: { scripts: [], styles: [], customBlocks: [] } })
        const result = parseVue(`<template>${html}</template>`, { filename })
        for (const error of result.errors) failures.push(`${path.relative(projectDirectory, filename)}: ${String(error)}`)
      }
    }
  }
  walk(courseDirectory)
}

const atlasFile = path.join(docsDirectory, 'view/原理图谱.md')
if (fs.existsSync(atlasFile)) {
  const source = fs.readFileSync(atlasFile, 'utf8')
  checkTokens(markdown.parse(source, {}), atlasFile)
  checkDiagramAssets(source, atlasFile)
  const html = markdown.render(source, { path: atlasFile, relativePath: 'view/原理图谱.md', frontmatter: {}, sfcBlocks: { scripts: [], styles: [], customBlocks: [] } })
  for (const error of parseVue(`<template>${html}</template>`, { filename: atlasFile }).errors) failures.push(`view/原理图谱.md: ${String(error)}`)
}

if (!requestedCourses.length) {
  const checkedRoots = checkedCourses.map(course => path.join(docsDirectory, course.directory) + path.sep)
  function checkSupplementalDirectory(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory() && ['.vitepress', 'public', 'node_modules'].includes(entry.name)) continue
      const filename = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        if (!checkedRoots.some(root => filename + path.sep === root)) checkSupplementalDirectory(filename)
      } else if (entry.isFile() && entry.name.endsWith('.md') && filename !== atlasFile) {
        checkTokens(markdown.parse(fs.readFileSync(filename, 'utf8'), {}), filename)
      }
    }
  }
  checkSupplementalDirectory(docsDirectory)
}

assert.deepEqual(catalog.domains.map(domain => domain.id), ['computer', 'frontend', 'backend', 'operations', 'fullstack'])
assert.equal(catalog.domains.reduce((total, domain) => total + domain.count, 0), catalog.articles.length)
for (const article of catalog.articles) assert.ok(catalog.domains.some(domain => domain.id === article.domain), `${article.id}: domain missing`)
for (const course of catalog.courses) assert.ok(catalog.domains.some(domain => domain.id === course.domain), `${course.id}: domain missing`)

assert.deepEqual(failures, [], `Invalid course links or phase directories:\n${failures.join('\n')}`)
console.log(JSON.stringify({
  totalArticles: catalog.articles.length,
  checkedLocalLinks: localLinks,
  checkedMechanismDiagrams: mechanismDiagrams,
  courses: checkedCourses.map(course => ({ id: course.id, lessons: course.count, stages: course.stages.length })),
  result: 'passed',
}, null, 2))
