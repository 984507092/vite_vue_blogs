import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { articleSources, buildArticleCatalog } from '../docs/common/article-metadata.mjs'
import { readArticlePages } from '../docs/common/content-files.mjs'

const projectDirectory = fileURLToPath(new URL('../', import.meta.url))
const catalog = buildArticleCatalog(readArticlePages(articleSources))
const requestedCourses = process.argv.slice(2)
const report = catalog.courses.filter(course => !requestedCourses.length || requestedCourses.includes(course.id)).map(course => {
  const lessons = course.stages.flatMap(stage => stage.articles).map(article => {
    const source = fs.readFileSync(path.join(projectDirectory, 'docs', `${article.id}.md`), 'utf8')
    const prose = source.replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '').replace(/^\s*```[^\r\n]*\r?\n[\s\S]*?^\s*```\s*$/gm, '')
    return { title: article.title, path: article.id, chineseProseCharacters: (prose.match(/[\u3400-\u9fff]/g) || []).length }
  })
  const counts = lessons.map(lesson => lesson.chineseProseCharacters).sort((first, second) => first - second)
  return {
    id: course.id,
    lessons: lessons.length,
    minimum: counts[0] || 0,
    median: counts[Math.floor(counts.length / 2)] || 0,
    average: Math.round(counts.reduce((total, count) => total + count, 0) / Math.max(1, counts.length)),
    below1000: lessons.filter(lesson => lesson.chineseProseCharacters < 1000),
    missingConcepts: (course.concepts || []).filter(concept => !concept.url).map(concept => concept.title),
  }
})

console.log(JSON.stringify(report, null, 2))
