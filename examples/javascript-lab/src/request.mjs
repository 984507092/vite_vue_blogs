export class HttpError extends Error {
  constructor(status, message = `HTTP ${status}`) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export async function fetchJson(url, options = {}) {
  const { timeout = 3000, signal, fetcher = fetch, method = 'GET', body, maxBytes = 65536 } = options;
  if (!Number.isFinite(timeout) || timeout <= 0 || !Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new TypeError('非法请求限额');
  }
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(new DOMException('请求超时', 'TimeoutError')), timeout);
  try {
    const response = await fetcher(url, {
      method,
      signal: controller.signal,
      headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new HttpError(response.status);
    if (!(response.headers.get('content-type') || '').toLowerCase().includes('application/json')) {
      throw new TypeError('响应不是JSON');
    }
    if (!response.body) throw new TypeError('响应体为空');
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;
        length += result.value.byteLength;
        if (length > maxBytes) throw new RangeError('响应超过限额');
        chunks.push(result.value);
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(length);
    let offset = 0;
    chunks.forEach(chunk => { bytes.set(chunk, offset); offset += chunk.byteLength; });
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
