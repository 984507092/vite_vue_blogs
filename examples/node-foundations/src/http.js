import { createServer } from 'node:http';
import { formatMoney, multiplyMoney, parseMoney } from './money.js';

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) { request.resume(); throw new HttpError(415, '需要application/json'); }
  const chunks = []; let bytes = 0; let oversized = false;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 4096) { oversized = true; chunks.length = 0; }
    if (!oversized) chunks.push(chunk);
  }
  if (oversized) throw new HttpError(413, '正文超过4096字节');
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'JSON语法错误'); }
}

function total(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).sort().join(',') !== 'quantity,unitPrice') throw new HttpError(400, '需要unitPrice和quantity两个字段');
  try {
    const price = parseMoney(input.unitPrice);
    if (price < 0n) throw new TypeError('单价不能为负');
    return { total: formatMoney(multiplyMoney(price, input.quantity)), currency: 'CNY' };
  } catch (error) { throw new HttpError(400, error.message); }
}

export function createFoundationServer() {
  const server = createServer(async (request, response) => {
    const send = (status, body, extra = {}) => { response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'x-content-type-options': 'nosniff', ...extra }); response.end(JSON.stringify(body)); };
    try {
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname === '/health') {
        if (request.method !== 'GET') return send(405, { error: '只允许GET' }, { allow: 'GET' });
        return send(200, { status: 'ok' });
      }
      if (url.pathname !== '/api/total') return send(404, { error: '路由不存在' });
      if (request.method !== 'POST') return send(405, { error: '只允许POST' }, { allow: 'POST' });
      return send(200, { data: total(await readJson(request)) });
    } catch (error) {
      request.resume();
      if (!response.destroyed && !response.headersSent) send(error instanceof HttpError ? error.status : 500, { error: error instanceof HttpError ? error.message : '内部错误' });
    }
  });
  server.requestTimeout = 5000;
  server.headersTimeout = 3000;
  server.keepAliveTimeout = 1000;
  return server;
}
