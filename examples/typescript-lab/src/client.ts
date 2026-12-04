import { parseArticle, parsePage } from './domain.js'
import type { Article, Page, Parser } from './domain.js'

export class HttpError extends Error {
  constructor(public readonly status: number) { super('HTTP ' + status); this.name = 'HttpError' }
}

export class ApiClient {
  constructor(private readonly baseUrl: string, private readonly fetcher: typeof fetch = fetch) {}

  async get<Value>(path: string, parse: Parser<Value>, signal?: AbortSignal): Promise<Value> {
    if (!path.startsWith('/') || path.startsWith('//')) throw new TypeError('Use an absolute API path')
    const address = new URL(path, this.baseUrl)
    if (address.origin !== new URL(this.baseUrl).origin) throw new TypeError('API path must stay on the configured origin')
    const options: RequestInit = { headers: { accept: 'application/json' } }
    if (signal) options.signal = signal
    const response = await this.fetcher(address, options)
    if (!response.ok) throw new HttpError(response.status)
    const input: unknown = await response.json()
    return parse(input)
  }

  article(id: string, signal?: AbortSignal): Promise<Article> {
    return this.get('/articles/' + encodeURIComponent(id), parseArticle, signal)
  }

  articles(signal?: AbortSignal): Promise<Page<Article>> {
    return this.get('/articles', input => parsePage(input, parseArticle), signal)
  }
}
