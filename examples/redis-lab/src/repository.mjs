import { readFile } from 'node:fs/promises'

export function createRepository(filename = new URL('../data/articles.json', import.meta.url)) {
  let reads = 0
  return {
    get reads() { return reads },
    async findById(id) {
      reads += 1
      const articles = JSON.parse(await readFile(filename, 'utf8'))
      return articles.find(article => article.id === id) ?? null
    },
  }
}
