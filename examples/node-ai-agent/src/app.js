import { randomUUID, timingSafeEqual } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { AgentRunner, AppError, ChatEngine, HistoryStore, NoteTools, sampleNotes } from './core.js';

function authenticate(header, tokens) {
  const supplied = Buffer.from(/^Bearer ([^\s]+)$/.exec(header ?? '')?.[1] ?? '');
  for (const [ownerId, token] of Object.entries(tokens)) {
    const expected = Buffer.from(token);
    if (supplied.length === expected.length && timingSafeEqual(supplied, expected)) return ownerId;
  }
  throw new AppError(401, 'UNAUTHORIZED', '缺少或无效的应用凭证');
}

function validate(input, kind) {
  const field = kind === 'chat' ? 'message' : 'question';
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => ![field, ...(kind === 'chat' ? ['sessionId'] : [])].includes(key))) throw new AppError(400, 'INVALID_INPUT', '请求字段无效');
  if (typeof input[field] !== 'string' || !input[field].trim() || input[field].length > 4000) throw new AppError(400, 'INVALID_INPUT', `${field}需要1到4000字符`);
  if (Object.hasOwn(input, 'sessionId') && (typeof input.sessionId !== 'string' || !/^[0-9a-f-]{36}$/.test(input.sessionId))) throw new AppError(400, 'INVALID_INPUT', 'sessionId格式无效');
  return { ...input, [field]: input[field].trim() };
}

async function readJson(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) { request.resume(); throw new AppError(415, 'MEDIA_TYPE', '需要application/json'); }
  let bytes = 0; let oversized = false; const chunks = [];
  for await (const chunk of request) { bytes += chunk.length; if (bytes > 16384) { oversized = true; chunks.length = 0; } if (!oversized) chunks.push(chunk); }
  if (oversized) throw new AppError(413, 'BODY_TOO_LARGE', '正文超过16KiB');
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new AppError(400, 'INVALID_JSON', 'JSON无效'); }
}

export function errorPayload(error, signal) {
  if (signal?.aborted && signal.reason?.name === 'TimeoutError') return { code: 'MODEL_TIMEOUT', message: '模型生成超时，请重试' };
  if (error instanceof AppError) return { code: error.code, message: error.message };
  return { code: 'INTERNAL_ERROR', message: '请求失败，请使用requestId排查' };
}

export async function writeEvent(response, type, data, signal) {
  signal.throwIfAborted();
  if (!response.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`)) await once(response, 'drain', { signal });
}

export function createAiServer({ model, settings, logger = entry => console.log(JSON.stringify(entry)) }) {
  const chat = new ChatEngine(model, new HistoryStore(), { contextBytes: settings.contextBytes });
  const agent = new AgentRunner(model, new NoteTools(sampleNotes), { maxSteps: settings.maxSteps, contextBytes: settings.contextBytes });
  const controllers = new Set();
  const server = createServer(async (request, response) => {
    const started = performance.now(); const requestId = randomUUID(); const cancellation = new AbortController();
    const timeout = AbortSignal.timeout(settings.timeoutMs);
    const signal = AbortSignal.any([cancellation.signal, timeout]);
    controllers.add(cancellation);
    const disconnected = () => { if (!response.writableEnded) cancellation.abort(new Error('Client disconnected')); };
    response.on('close', disconnected);
    let turn;
    const url = new URL(request.url, 'http://localhost');
    response.setHeader('x-request-id', requestId);
    response.setHeader('x-content-type-options', 'nosniff');
    const json = (status, value) => { response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }); response.end(JSON.stringify(value)); };
    try {
      if (request.method === 'GET' && url.pathname === '/health') return json(200, { status: 'ok', provider: model.name });
      if (request.method === 'GET' && url.pathname === '/') { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return response.end(await readFile(new URL('../public/index.html', import.meta.url))); }
      if (request.method === 'GET' && url.pathname === '/client.js') { response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' }); return response.end(await readFile(new URL('../public/client.js', import.meta.url))); }
      if (!['/api/chat', '/api/agent'].includes(url.pathname)) throw new AppError(404, 'NOT_FOUND', '路由不存在');
      if (request.method !== 'POST') { response.setHeader('allow', 'POST'); throw new AppError(405, 'METHOD_NOT_ALLOWED', '只允许POST'); }
      const ownerId = authenticate(request.headers.authorization, settings.tokens);
      const input = validate(await readJson(request), url.pathname === '/api/chat' ? 'chat' : 'agent');
      if (url.pathname === '/api/agent') return json(200, { data: await agent.run(ownerId, input.question, signal), requestId });
      turn = chat.open(ownerId, input);
      response.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' });
      response.flushHeaders();
      for await (const event of chat.stream(turn, signal)) await writeEvent(response, event.type, event.data, signal);
      response.end();
    } catch (error) {
      const payload = { ...errorPayload(error, signal), requestId };
      if (!response.destroyed && !response.writableEnded) {
        if (response.headersSent) response.end(`event: error\ndata: ${JSON.stringify(payload)}\n\n`);
        else json(error instanceof AppError ? error.status : timeout.aborted ? 504 : 500, { error: payload });
      }
    } finally {
      turn?.release(); controllers.delete(cancellation); response.off('close', disconnected);
      logger({ requestId, method: request.method, path: url.pathname, status: response.statusCode, durationMs: Math.round(performance.now() - started), aborted: signal.aborted });
    }
  });
  server.requestTimeout = 20000; server.headersTimeout = 10000; server.keepAliveTimeout = 3000;
  return { server, cancelAll: () => { for (const controller of controllers) controller.abort(new Error('Server shutting down')); } };
}
