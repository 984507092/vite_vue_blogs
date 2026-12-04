import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { AgentRunner, ChatEngine, FakeModel, HistoryStore, NoteTools, ResponsesModel, packContext, parseSse } from '../src/core.js';

test('context evicts complete turns and rejects an oversized current message', () => {
  const history = [
    { role: 'user', content: 'a'.repeat(200) }, { role: 'assistant', content: 'b'.repeat(200) },
    { role: 'user', content: 'recent' }, { role: 'assistant', content: 'kept' },
  ];
  const result = packContext(history, 'now', 400);
  assert.deepEqual(result.input.map(item => item.content), ['recent', 'kept', 'now']);
  assert.ok(result.bytes <= 400);
  assert.throws(() => packContext([], '中'.repeat(300), 400), /预算/);
});

test('history ownership and single in-flight request are enforced; failure never commits', () => {
  const store = new HistoryStore();
  const first = store.open('alice', undefined, 'hello', 12000);
  assert.throws(() => store.open('bob', first.id, 'steal', 12000), error => error.status === 404);
  assert.throws(() => store.open('alice', first.id, 'race', 12000), error => error.status === 409);
  first.release();
  const next = store.open('alice', first.id, 'retry', 12000);
  assert.equal(next.input.length, 1);
  next.commit('answer');
  const third = store.open('alice', first.id, 'followup', 12000);
  assert.deepEqual(third.input.map(item => item.content), ['retry', 'answer', 'followup']);
  third.release();
});

test('fake chat streams metadata, deltas and done and commits only final answer', async () => {
  const engine = new ChatEngine(new FakeModel(), new HistoryStore(), { contextBytes: 12000 });
  const turn = engine.open('alice', { message: '你好' });
  const events = [];
  for await (const event of engine.stream(turn, AbortSignal.timeout(2000))) events.push(event);
  assert.equal(events[0].type, 'meta');
  assert.ok(events.filter(event => event.type === 'delta').map(event => event.data.text).join('').includes('离线 fake'));
  assert.equal(events.at(-1).type, 'done');
  const next = engine.open('alice', { sessionId: turn.id, message: '再问' });
  assert.equal(next.input.length, 3);
  next.release();
});

test('aborted chat releases session and does not append a partial assistant message', async () => {
  const model = { name: 'slow', async *stream(input, signal) { yield 'partial'; await new Promise((resolve, reject) => { signal.addEventListener('abort', () => reject(signal.reason), { once: true }); }); } };
  const engine = new ChatEngine(model, new HistoryStore(), { contextBytes: 12000 });
  const turn = engine.open('alice', { message: 'hello' });
  const cancellation = new AbortController();
  await assert.rejects(async () => { for await (const event of engine.stream(turn, cancellation.signal)) if (event.type === 'delta') cancellation.abort(new Error('cancelled')); }, /cancelled/);
  const next = engine.open('alice', { sessionId: turn.id, message: 'retry' });
  assert.equal(next.input.length, 1);
  next.release();
});

test('SSE parser handles split UTF-8, CRLF, multi-line data and unterminated final frame', async () => {
  const bytes = Buffer.from('event: delta\r\ndata: {"text":\r\ndata: "中文"}\r\n\r\ndata: {"last":true}');
  async function* chunks() { for (let index = 0; index < bytes.length; index += 2) yield bytes.subarray(index, index + 2); }
  const records = [];
  for await (const record of parseSse(chunks())) records.push(record);
  assert.equal(records[0].event, 'delta');
  assert.deepEqual(JSON.parse(records[0].data), { text: '中文' });
  assert.deepEqual(JSON.parse(records[1].data), { last: true });
});

test('read-only tools validate schema and never return another owner note', async () => {
  const tools = new NoteTools([
    { id: 'a', ownerId: 'alice', title: 'Node', content: 'streams' },
    { id: 'b', ownerId: 'bob', title: 'Secret', content: 'private' },
  ]);
  assert.equal((await tools.execute('alice', 'search_notes', { query: 'node', limit: 3 })).notes.length, 1);
  assert.equal((await tools.execute('alice', 'read_note', { id: 'b' })).error.code, 'NOT_FOUND');
  assert.equal((await tools.execute('alice', 'search_notes', { query: '', limit: 99 })).error.code, 'INVALID_ARGUMENTS');
  assert.equal((await tools.execute('alice', 'delete_note', { id: 'a' })).error.code, 'UNKNOWN_TOOL');
  assert.equal((await tools.execute('alice', 'read_note', { id: 'a', ownerId: 'bob' })).error.code, 'INVALID_ARGUMENTS');
});

test('agent carries exact call_id outputs through search, read and final answer', async () => {
  const tools = new NoteTools([{ id: 'a', ownerId: 'alice', title: 'Node', content: 'Use pipeline for backpressure' }]);
  const runner = new AgentRunner(new FakeModel(), tools, { maxSteps: 5, contextBytes: 12000 });
  const result = await runner.run('alice', 'Node', AbortSignal.timeout(2000));
  assert.equal(result.status, 'completed');
  assert.equal(result.steps, 3);
  assert.deepEqual(result.trace.map(item => item.tool), ['search_notes', 'read_note']);
  assert.ok(result.answer.includes('pipeline'));
});

test('agent returns limit state, rejects duplicate call ids and reports malformed arguments', async () => {
  let calls = 0;
  const model = { async complete() { calls += 1; return [{ type: 'function_call', name: 'read_note', call_id: 'same', arguments: '{bad' }]; } };
  const runner = new AgentRunner(model, new NoteTools([]), { maxSteps: 3, contextBytes: 12000 });
  const result = await runner.run('alice', 'question', AbortSignal.timeout(2000));
  assert.equal(result.status, 'failed');
  assert.equal(result.error.code, 'INVALID_TOOL_PROTOCOL');
  assert.equal(result.trace[0].result.error.code, 'INVALID_ARGUMENTS');
  const endless = { async complete() { return [{ type: 'function_call', name: 'read_note', call_id: String(++calls), arguments: '{"id":"missing"}' }]; } };
  const limited = await new AgentRunner(endless, new NoteTools([]), { maxSteps: 2, contextBytes: 12000 }).run('alice', 'q', AbortSignal.timeout(2000));
  assert.equal(limited.status, 'limit_reached');
  assert.equal(limited.steps, 2);
});

test('Responses adapter sends tools and function_call_output and streams official event shapes', async context => {
  const requests = [];
  const server = createServer(async (request, response) => {
    let body = ''; for await (const chunk of request) body += chunk;
    const input = JSON.parse(body); requests.push(input);
    assert.equal(request.headers.authorization, 'Bearer local-protocol-key');
    if (input.stream) {
      response.writeHead(200, { 'content-type': 'text/event-stream' });
      response.write('data: {"type":"response.output_text.delta","delta":"provider text"}\n\n');
      response.end('data: {"type":"response.completed","response":{"status":"completed"}}\n\n');
    } else { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify({ status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'complete' }] }] })); }
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  context.after(() => new Promise(resolve => server.close(resolve)));
  const model = new ResponsesModel({ baseUrl: `http://127.0.0.1:${server.address().port}/v1`, apiKey: 'local-protocol-key', model: 'protocol-model' });
  const input = [{ role: 'user', content: 'hello' }];
  let answer = ''; for await (const text of model.stream(input, AbortSignal.timeout(1000))) answer += text;
  assert.equal(answer, 'provider text');
  await model.complete([...input, { type: 'function_call', name: 'read_note', call_id: 'call-1', arguments: '{"id":"a"}' }, { type: 'function_call_output', call_id: 'call-1', output: '{"title":"a"}' }], [], AbortSignal.timeout(1000));
  assert.equal(requests[0].store, false);
  assert.equal(requests[1].input.at(-1).call_id, 'call-1');
  assert.equal(requests[0].model, 'protocol-model');
});

test('provider EOF without completed is failure rather than a silently committed partial answer', async context => {
  const server = createServer((request, response) => { request.resume(); response.setHeader('content-type', 'text/event-stream'); response.end('data: {"type":"response.output_text.delta","delta":"partial"}\n\n'); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  context.after(() => new Promise(resolve => server.close(resolve)));
  const model = new ResponsesModel({ baseUrl: `http://127.0.0.1:${server.address().port}`, apiKey: 'local', model: 'local' });
  await assert.rejects(async () => { for await (const text of model.stream([], AbortSignal.timeout(1000))) void text; }, /未完成/);
});
