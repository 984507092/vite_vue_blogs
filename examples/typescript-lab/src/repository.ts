import type { Article, ArticlePatch, NewArticle, Page, Result } from './domain.js'

export class ArticleRepository {
  private readonly articles = new Map<string, Article>()
  private nextId = 1

  create(input: NewArticle): Article {
    const title = input.title.trim()
    if (!title || title.length > 100) throw new TypeError('Invalid title')
    const article: Article = { id: String(this.nextId++), title, status: 'draft', revision: 1 }
    this.articles.set(article.id, article)
    return structuredClone(article)
  }

  get(id: string): Article | undefined {
    const article = this.articles.get(id)
    return article ? structuredClone(article) : undefined
  }

  update(id: string, revision: number, patch: ArticlePatch): Result<Article, 'not-found' | 'conflict' | 'invalid-title' | 'invalid-status'> {
    const current = this.articles.get(id)
    if (!current) return { ok: false, error: 'not-found' }
    if (current.revision !== revision) return { ok: false, error: 'conflict' }
    if (patch.title !== undefined && (!patch.title.trim() || patch.title.length > 100)) return { ok: false, error: 'invalid-title' }
    if (patch.status !== undefined && patch.status !== 'draft' && patch.status !== 'published') return { ok: false, error: 'invalid-status' }
    const updated: Article = { ...current, title: patch.title?.trim() ?? current.title, status: patch.status ?? current.status, revision: current.revision + 1 }
    this.articles.set(id, updated)
    return { ok: true, value: structuredClone(updated) }
  }

  remove(id: string, revision: number): Result<null, 'not-found' | 'conflict'> {
    const current = this.articles.get(id)
    if (!current) return { ok: false, error: 'not-found' }
    if (current.revision !== revision) return { ok: false, error: 'conflict' }
    this.articles.delete(id)
    return { ok: true, value: null }
  }

  list(page = 1, pageSize = 10): Page<Article> {
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new TypeError('Invalid pagination')
    const all = [...this.articles.values()]
    return { items: structuredClone(all.slice((page - 1) * pageSize, page * pageSize)), total: all.length, page, pageSize }
  }
}
