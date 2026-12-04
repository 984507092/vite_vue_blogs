import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMainThread, threadId } from 'node:worker_threads';
import test from 'node:test';
import { inspectMainLoop } from '../src/main-loop.js';
import { requestWorker } from '../src/worker-client.js';
import { incrementCount, readCount } from '../src/worker-state.js';

test('main entry and async completion callbacks execute on the same main JS thread', async () => {
  const result = await inspectMainLoop();
  assert.equal(isMainThread, true);
  assert.equal(threadId, 0);
  assert.deepEqual(result.events.map(event => event.name), ['sync', 'microtask', 'file']);
  assert.ok(result.events.every(event => event.isMainThread && event.threadId === 0));
  assert.equal(result.sum, 50005000);
  assert.equal(result.fileRead, true);
});

test('message round trip uses the same process but isolated module state and cloned input', async () => {
  incrementCount();
  incrementCount();
  const before = readCount();
  const note = { title: 'main title' };
  const result = await requestWorker({ operation: 'inspect', note });
  assert.equal(result.data.pid, process.pid);
  assert.notEqual(result.workerThreadId, threadId);
  assert.equal(result.data.isMainThread, false);
  assert.equal(result.data.moduleCount, 1);
  assert.equal(readCount(), before);
  assert.equal(note.title, 'main title');
  assert.equal(result.data.note.title, 'worker title');
  assert.equal(result.exitCode, 0);
});

test('ArrayBuffer cloning preserves sender bytes while transfer detaches sender ownership', async () => {
  const cloned = new Uint8Array([4, 5]).buffer;
  const cloneResult = await requestWorker({ operation: 'buffer', buffer: cloned });
  assert.equal(cloned.byteLength, 2);
  assert.equal(new Uint8Array(cloned)[0], 4);
  assert.equal(new Uint8Array(cloneResult.data.buffer)[0], 5);
  const transferred = new Uint8Array([9, 10]).buffer;
  const transferResult = await requestWorker(
    { operation: 'buffer', buffer: transferred }, { transferList: [transferred] });
  assert.equal(transferred.byteLength, 0);
  assert.deepEqual([...new Uint8Array(transferResult.data.buffer)], [10, 10]);
  assert.equal(transferResult.exitCode, 0);
});

test('uncaught worker exception rejects the task and is fully joined before returning', async () => {
  await assert.rejects(requestWorker({ operation: 'throw' }), /deliberate worker failure/);
});

test('zero exit without a result is a failed protocol rather than a permanently pending task', async () => {
  await assert.rejects(requestWorker({ operation: 'exit' }), /without a result/);
});

test('a waiting worker is terminated on deadline instead of leaving a referenced interval', async () => {
  await assert.rejects(requestWorker({ operation: 'wait' }, { timeoutMs: 100 }),
    error => error.name === 'TimeoutError');
});

test('pre-cancel and cancellation after the worker started preserve the caller reason', async () => {
  const before = new AbortController();
  const reason = new Error('caller canceled');
  before.abort(reason);
  await assert.rejects(requestWorker({ operation: 'inspect', note: {} }, { signal: before.signal }),
    error => error === reason);
  const during = new AbortController();
  let started = false;
  await assert.rejects(requestWorker({ operation: 'wait' }, {
    signal: during.signal,
    onStarted() { started = true; during.abort(reason); },
  }), error => error === reason);
  assert.equal(started, true);
});

test('uncloneable messages reject and cleanup the already created worker', async () => {
  await assert.rejects(requestWorker({ operation: 'inspect', note: { callback() {} } }),
    error => error.name === 'DataCloneError');
});

test('standalone lifecycle demo exits without process.exit or unref hiding a leaked worker', () => {
  const project = fileURLToPath(new URL('../', import.meta.url));
  const result = spawnSync(process.execPath, ['src/worker-lifecycle-demo.js'], {
    cwd: project, encoding: 'utf8', timeout: 8000,
  });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(report.statuses, [
    'success', 'worker-error', 'missing-result', 'canceled', 'TimeoutError', 'DataCloneError',
  ]);
});
