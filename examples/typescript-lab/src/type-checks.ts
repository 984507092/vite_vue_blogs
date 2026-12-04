import type { Article, ArticlePatch, Result } from './domain.js'

type Equal<Left, Right> = (<Value>() => Value extends Left ? 1 : 2) extends (<Value>() => Value extends Right ? 1 : 2) ? true : false
type Expect<Value extends true> = Value
type Success<Value> = Extract<Result<Value>, { ok: true }>['value']
export type ContractChecks = [
  Expect<Equal<Article['status'], 'draft' | 'published'>>,
  Expect<Equal<keyof ArticlePatch, 'title' | 'status'>>,
  Expect<Equal<Success<Article>, Article>>,
  Expect<Equal<ReturnType<() => Promise<Article>>, Promise<Article>>>,
]

export const statusLabels = { draft: '草稿', published: '已发布' } satisfies Record<Article['status'], string>
