import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { HttpError } from './errors.js';
import { parseListQuery, validateNote } from './validation.js';

function readJson(request, maximumBytes = 32768) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) {
    request.resume();
    throw new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', '请使用 application/json');
  }
  return new Promise((resolve, reject) => {
    let chunks = [];
    let bytes = 0;
    let oversized = false;
    request.on('data', chunk => {
      bytes += chunk.length;
      if (oversized) return;
      if (bytes > maximumBytes) {
        oversized = true;
        chunks = [];
        reject(new HttpError(413, 'BODY_TOO_LARGE', '请求体超过 32 KiB'));
      } else chunks.push(chunk);
    });
    request.on('end', () => {
      if (oversized) return;
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new HttpError(400, 'INVALID_JSON', 'JSON 格式无效')); }
    });
    request.on('error', reject);
    request.on('aborted', () => reject(new HttpError(400, 'REQUEST_ABORTED', '请求被中断')));
  });
}

function send(response, status, payload, headers = {}) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', ...headers });
  response.end(status === 204 ? undefined : JSON.stringify(payload));
}

export function createNotesServer({ store, logger = entry => console.log(JSON.stringify(entry)) }) {
  const server = createServer(async (request, response) => {
    const requestId = randomUUID();
    const started = performance.now();
    let pathname = '/';
    response.setHeader('x-request-id', requestId);
    response.once('finish', () => logger({ requestId, method: request.method, path: pathname, status: response.statusCode, durationMs: Math.round(performance.now() - started) }));
    try {
      const url = new URL(request.url, 'http://localhost');
      pathname = url.pathname;
      if (pathname === '/health' && request.method === 'GET') return send(response, 200, { status: 'ok' });
      if (pathname === '/api/notes') {
        if (request.method === 'GET') return send(response, 200, await store.list(parseListQuery(url.searchParams)));
        if (request.method === 'POST') {
          const note = await store.create(validateNote(await readJson(request)));
          return send(response, 201, { data: note }, { location: `/api/notes/${note.id}` });
        }
        response.setHeader('allow', 'GET, POST');
        throw new HttpError(405, 'METHOD_NOT_ALLOWED', '方法不允许');
      }
      const match = /^\/api\/notes\/([0-9a-f-]{36})$/.exec(pathname);
      if (match) {
        const identifier = match[1];
        if (request.method === 'GET') return send(response, 200, { data: await store.get(identifier) });
        if (request.method === 'PATCH') return send(response, 200, { data: await store.update(identifier, validateNote(await readJson(request), true)) });
        if (request.method === 'DELETE') { await store.delete(identifier); return send(response, 204); }
        response.setHeader('allow', 'GET, PATCH, DELETE');
        throw new HttpError(405, 'METHOD_NOT_ALLOWED', '方法不允许');
      }
      throw new HttpError(404, 'NOT_FOUND', '路由不存在');
    } catch (error) {
      request.resume();
      const known = error instanceof HttpError;
      if (!known) logger({ requestId, level: 'error', message: 'Internal server error', errorName: error.name });
      if (!response.destroyed && !response.headersSent) send(response, known ? error.status : 500, { error: { code: known ? error.code : 'INTERNAL_ERROR', message: known ? error.message : '服务器内部错误', requestId } });
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 5000;
  return server;
}
