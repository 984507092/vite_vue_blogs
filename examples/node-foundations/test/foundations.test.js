import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parseMoney, formatMoney, multiplyMoney, allocateMoney } from '../src/money.js';
import { saveJson, loadJson, copyFileStream } from '../src/data.js';
import { createFoundationServer } from '../src/http.js';
import { calculateInWorker } from '../src/threads.js';

test('decimal strings become exact integer minor units without Number conversion', () => {
  assert.equal(parseMoney('0.1') + parseMoney('0.20'), 30n);
  assert.equal(parseMoney('-12.34'), -1234n);
  assert.equal(parseMoney('9007199254740993.01'), 900719925474099301n);
  assert.equal(formatMoney(-1n), '-0.01');
  assert.equal(formatMoney(100n), '1.00');
  assert.equal(formatMoney(parseMoney('12')), '12.00');
});

test('invalid, ambiguous and excessive precision money inputs are rejected', () => {
  for (const input of [0.1, '', ' 1.00', '01.00', '+1', '1e2', 'NaN', '1.234', '.5', '1.', '-0.00']) assert.throws(() => parseMoney(input), TypeError);
  assert.throws(() => formatMoney(1), TypeError);
  assert.throws(() => multiplyMoney(100n, -1), TypeError);
});

test('multiplication and remainder allocation preserve exact totals', () => {
  assert.equal(multiplyMoney(parseMoney('19.90'), 3), 5970n);
  assert.deepEqual(allocateMoney(100n, 3), [34n, 33n, 33n]);
  assert.deepEqual(allocateMoney(2n, 4), [1n, 1n, 0n, 0n]);
  assert.throws(() => allocateMoney(-1n, 3), TypeError);
  assert.throws(() => allocateMoney(1n, 0), TypeError);
});

async function directory(context) {
  const root = await mkdtemp(join(tmpdir(), 'node-foundations-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('JSON save creates directories and real reopening preserves UTF-8 data', async context => {
  const root = await directory(context);
  const file = join(root, 'nested', 'notes.json');
  const notes = [{ id: '1', title: '中文🌍', price: '0.30' }];
  await saveJson(file, notes);
  assert.deepEqual(await loadJson(file), notes);
  assert.equal(JSON.parse(await readFile(file, 'utf8'))[0].title, '中文🌍');
  await assert.rejects(() => loadJson(join(root, 'missing.json')), error => error.code === 'ENOENT');
});

test('stream copying preserves every byte and refuses overwriting an existing target', async context => {
  const root = await directory(context);
  const source = join(root, 'source.json');
  const target = join(root, 'target.json');
  await saveJson(source, { content: '多字节内容'.repeat(20000) });
  await copyFileStream(source, target);
  assert.deepEqual(await readFile(target), await readFile(source));
  await assert.rejects(() => copyFileStream(source, target), error => error.code === 'EEXIST');
});

async function serverFixture(context) {
  const server = createFoundationServer();
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  context.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, request: (path, body) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) };
}

test('real HTTP routes calculate exact totals and distinguish method, path and validation', async context => {
  const { base, request } = await serverFixture(context);
  assert.equal((await (await fetch(base + '/health')).json()).status, 'ok');
  const result = await request('/api/total', { unitPrice: '19.90', quantity: 3 });
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { data: { total: '59.70', currency: 'CNY' } });
  assert.equal((await request('/api/total', { unitPrice: 0.1, quantity: 3 })).status, 400);
  assert.equal((await request('/api/total', { unitPrice: '1', quantity: 3, admin: true })).status, 400);
  assert.equal((await fetch(base + '/api/total')).status, 405);
  assert.equal((await fetch(base + '/missing')).status, 404);
});

test('HTTP rejects malformed JSON, wrong media type and byte overflow', async context => {
  const { base } = await serverFixture(context);
  const send = (body, type = 'application/json') => fetch(base + '/api/total', { method: 'POST', headers: { 'content-type': type }, body });
  assert.equal((await send('{')).status, 400);
  assert.equal((await send('{}', 'text/plain')).status, 415);
  assert.equal((await send(JSON.stringify({ text: '中'.repeat(4000) }))).status, 413);
});

test('worker calculation returns an exact result with a distinct thread and isolates mutation', async () => {
  const input = { maximum: 100000, label: 'main' };
  const result = await calculateInWorker(input);
  assert.equal(result.sum, 5000050000);
  assert.notEqual(result.threadId, 0);
  assert.equal(result.label, 'worker');
  assert.equal(input.label, 'main');
  await assert.rejects(() => calculateInWorker({ maximum: -1 }), /maximum/);
});
