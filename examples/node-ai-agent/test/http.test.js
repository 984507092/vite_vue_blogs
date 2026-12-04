import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createAiServer } from '../src/app.js';
import { FakeModel, parseSse } from '../src/core.js';

async function fixture(context, model = new FakeModel(), timeoutMs = 2000) {
  const logs = [];
  const { server } = createAiServer({ model, settings: { tokens: { alice: 'alice-test-token-123456', bob: 'bob-test-token-123456' }, contextBytes: 12000, maxSteps: 5, timeoutMs }, logger: entry => logs.push(entry) });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  context.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, body, token = 'alice-test-token-123456', signal) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body), signal });
  return { call, base, logs };
}

test('HTTP SSE succeeds, history is owned and agent tools return a final answer', async context => {
  const { call } = await fixture(context);
  const response = await call('/api/chat', { message: 'Node' });
  assert.equal(response.status, 200);
  assert.ok(response.headers.get('content-type').includes('text/event-stream'));
  const events = []; for await (const event of parseSse(response.body)) events.push({ type: event.event, ...JSON.parse(event.data) });
  assert.equal(events.at(-1).type, 'done');
  const sessionId = events[0].sessionId;
  const other = await call('/api/chat', { message: 'steal', sessionId }, 'bob-test-token-123456');
  assert.equal(other.status, 404); await other.text();
  const agent = await call('/api/agent', { question: 'Node' });
  const result = await agent.json();
  assert.equal(result.data.status, 'completed');
  assert.ok(result.data.answer.includes('背压'));
});

test('HTTP rejects bad auth, unknown fields and oversized body before SSE headers', async context => {
  const { call } = await fixture(context);
  for (const [body, token, expected] of [[{ message: 'x' }, 'wrong', 401], [{ message: 'x', apiKey: 'leak' }, undefined, 400], [{ message: ' ' }, undefined, 400], [{ message: 'x'.repeat(40000) }, undefined, 413]]) {
    const response = await call('/api/chat', body, token);
    assert.equal(response.status, expected); assert.ok(response.headers.get('content-type').includes('application/json')); await response.text();
  }
});

test('model timeout emits SSE error without done and logs exclude secrets and prompt', async context => {
  const model = { name: 'slow', async *stream(input, signal) { await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true })); yield 'unreachable'; } };
  const { call, logs } = await fixture(context, model, 30);
  const response = await call('/api/chat', { message: 'private prompt' });
  const events = []; for await (const event of parseSse(response.body)) events.push(event);
  assert.equal(events.at(-1).event, 'error');
  assert.equal(JSON.parse(events.at(-1).data).code, 'MODEL_TIMEOUT');
  assert.equal(events.some(event => event.event === 'done'), false);
  assert.equal(JSON.stringify(logs).includes('private prompt'), false);
  assert.equal(JSON.stringify(logs).includes('alice-test-token'), false);
});

test('client disconnect cancels downstream model generation', async context => {
  let cancelled;
  const observed = new Promise(resolve => { cancelled = resolve; });
  const model = { name: 'cancellable', async *stream(input, signal) { yield 'first'; await new Promise((resolve, reject) => { signal.addEventListener('abort', () => { cancelled(); reject(signal.reason); }, { once: true }); }); } };
  const { call } = await fixture(context, model);
  const controller = new AbortController();
  const response = await call('/api/chat', { message: 'cancel me' }, undefined, controller.signal);
  const reader = response.body.getReader();
  await reader.read(); controller.abort();
  await Promise.race([observed, new Promise((resolve, reject) => setTimeout(() => reject(new Error('model did not cancel')), 1000).unref())]);
});
