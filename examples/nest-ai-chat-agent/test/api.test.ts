import assert from 'node:assert/strict';
import test, { TestContext } from 'node:test';
import { createApplication } from '../src/bootstrap.js';
import { FakeModel, parseSse } from '../src/core.js';

async function fixture(context: TestContext, model: unknown = new FakeModel(), timeoutMs = 2000) {
  const app = await createApplication({ model, settings: { host: '127.0.0.1', port: 3400, timeoutMs, contextBytes: 12000, maxSteps: 5, tokens: { alice: 'alice-test-token-123456', bob: 'bob-test-token-123456' } }, logger: false });
  await app.listen(0, '127.0.0.1'); context.after(() => app.close());
  const base = await app.getUrl();
  const call = (path: string, body: unknown, token = 'alice-test-token-123456', signal?: AbortSignal) => fetch(base + path, { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  return { app, call, base };
}

test('Nest DI model streams real HTTP SSE and isolates session owners', async context => {
  const { call } = await fixture(context);
  const response = await call('/api/chat', { message: 'Nest' });
  assert.equal(response.status, 200);
  const events = [];
  for await (const event of parseSse(response.body)) events.push({ type: event.event, data: JSON.parse(event.data) });
  assert.equal(events.at(-1)?.type, 'done');
  assert.equal(events[0].data.provider, 'fake');
  const rejected = await call('/api/chat', { message: 'read', sessionId: events[0].data.sessionId }, 'bob-test-token-123456');
  assert.equal(rejected.status, 404); await rejected.text();
});

test('Nest Guard, DTO and body parser reject failures before opening SSE', async context => {
  const { call } = await fixture(context);
  for (const [body, token, status] of [[{ message: 'x' }, 'wrong', 401], [{ message: 'x', ownerId: 'bob' }, undefined, 400], [{ message: 'x', sessionId: null }, undefined, 400], [{ message: ' ' }, undefined, 400], [{ message: 'x'.repeat(40000) }, undefined, 413]] as const) {
    const response = await call('/api/chat', body, token);
    assert.equal(response.status, status); assert.ok(response.headers.get('content-type')?.includes('application/json')); await response.text();
  }
});

test('Nest AgentService passes tools through DI and keeps private notes isolated', async context => {
  const { call } = await fixture(context);
  const response = await call('/api/agent', { question: 'Nest' });
  const result = (await response.json()).data;
  assert.equal(result.status, 'completed');
  assert.equal(result.steps, 3);
  assert.deepEqual(result.trace.map((item: { tool: string }) => item.tool), ['search_notes', 'read_note']);
  assert.ok(result.answer.includes('provider'));
});

test('Nest streaming timeout uses an error event and never emits done', async context => {
  const model = { name: 'slow', async *stream(input: unknown, signal: AbortSignal) { await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })); yield 'unreachable'; } };
  const { call } = await fixture(context, model, 30);
  const response = await call('/api/chat', { message: 'hello' });
  const events = []; for await (const event of parseSse(response.body)) events.push(event);
  assert.equal(events.at(-1)?.event, 'error');
  assert.equal(JSON.parse(events.at(-1)!.data).code, 'MODEL_TIMEOUT');
  assert.equal(events.some(event => event.event === 'done'), false);
});

test('Nest response disconnect aborts the injected model signal', async context => {
  let resolveCancelled: () => void = () => {};
  const cancelled = new Promise<void>(resolve => { resolveCancelled = resolve; });
  const model = { name: 'cancellable', async *stream(input: unknown, signal: AbortSignal) { yield 'first'; await new Promise((resolve, reject) => signal.addEventListener('abort', () => { resolveCancelled(); reject(signal.reason); }, { once: true })); } };
  const { call } = await fixture(context, model);
  const controller = new AbortController();
  const response = await call('/api/chat', { message: 'hello' }, undefined, controller.signal);
  await response.body!.getReader().read(); controller.abort();
  await Promise.race([cancelled, new Promise((resolve, reject) => setTimeout(() => reject(new Error('not cancelled')), 1000).unref())]);
});

test('Nest serves a same-origin browser client without embedding provider credentials', async context => {
  const { base } = await fixture(context);
  const html = await (await fetch(base)).text();
  assert.ok(html.includes('/client.js'));
  const script = await (await fetch(base + '/client.js')).text();
  assert.ok(script.includes('getReader'));
  assert.equal(script.includes('OPENAI_API_KEY'), false);
});
