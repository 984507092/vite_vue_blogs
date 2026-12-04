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
    if (token.type === 'link_open') checkLocalTarget(token.attrGet('href'), sourceFile)
    if (token.type === 'image') checkLocalTarget(token.attrGet('src'), sourceFile)
    if (token.type === 'html_inline' || token.type === 'html_block') {
      for (const match of token.content.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/g)) checkLocalTarget(match[1], sourceFile)
    }
    if (token.children) checkTokens(token.children, sourceFile)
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
        checkTokens(markdown.parse(source, {}), filename)
        const html = markdown.render(source, { path: filename, relativePath: path.relative(docsDirectory, filename), frontmatter: {}, sfcBlocks: { scripts: [], styles: [], customBlocks: [] } })
        const result = parseVue(`<template>${html}</template>`, { filename })
        for (const error of result.errors) failures.push(`${path.relative(projectDirectory, filename)}: ${String(error)}`)
      }
    }
  }
  walk(courseDirectory)
}

assert.deepEqual(catalog.domains.map(domain => domain.id), ['frontend', 'backend', 'operations'])
assert.equal(catalog.domains.reduce((total, domain) => total + domain.count, 0), catalog.articles.length)
for (const article of catalog.articles) assert.ok(catalog.domains.some(domain => domain.id === article.domain), `${article.id}: domain missing`)
for (const course of catalog.courses) assert.ok(catalog.domains.some(domain => domain.id === course.domain), `${course.id}: domain missing`)

assert.deepEqual(failures, [], `Invalid course links or phase directories:\n${failures.join('\n')}`)
console.log(JSON.stringify({
  totalArticles: catalog.articles.length,
  checkedLocalLinks: localLinks,
  courses: checkedCourses.map(course => ({ id: course.id, lessons: course.count, stages: course.stages.length })),
  result: 'passed',
}, null, 2))
