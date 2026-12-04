export interface Article {
  readonly id: string
  title: string
  status: 'draft' | 'published'
  revision: number
}

export type NewArticle = Pick<Article, 'title'>
export type ArticlePatch = Partial<Pick<Article, 'title' | 'status'>>
export type Result<Value, Failure = string> = { ok: true; value: Value } | { ok: false; error: Failure }
export interface Page<Value> { items: Value[]; total: number; page: number; pageSize: number }
export type Parser<Value> = (input: unknown) => Value

export function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input)
}

export function parseArticle(input: unknown): Article {
  if (!isRecord(input) || typeof input.id !== 'string' || !input.id || input.id.length > 100 || typeof input.title !== 'string' || !input.title.trim() || input.title.length > 100 || (input.status !== 'draft' && input.status !== 'published') || !Number.isSafeInteger(input.revision) || Number(input.revision) < 1) throw new TypeError('Invalid article')
  return { id: input.id, title: input.title, status: input.status, revision: Number(input.revision) }
}

export function parsePage<Value>(input: unknown, parseItem: Parser<Value>): Page<Value> {
  if (!isRecord(input) || !Array.isArray(input.items) || input.items.length > 100 || !Number.isSafeInteger(input.total) || Number(input.total) < 0 || !Number.isSafeInteger(input.page) || Number(input.page) < 1 || !Number.isSafeInteger(input.pageSize) || Number(input.pageSize) < 1 || Number(input.pageSize) > 100 || input.items.length > Number(input.pageSize) || input.items.length > Number(input.total)) throw new TypeError('Invalid page')
  return { items: input.items.map(parseItem), total: Number(input.total), page: Number(input.page), pageSize: Number(input.pageSize) }
}

export function assertNever(value: never): never { throw new Error('Unexpected state: ' + String(value)) }

export function formatResult<Value>(result: Result<Value>): string {
  switch (result.ok) {
    case true: return JSON.stringify(result.value)
    case false: return result.error
    default: return assertNever(result)
  }
}
