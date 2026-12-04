import test from 'node:test';
import assert from 'node:assert/strict';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

test('native async executes its prefix immediately but returns a distinct adopting promise', async () => {
  const events = [];
  const source = deferred();
  async function read() { events.push('body'); return source.promise; }
  const result = read();
  events.push('caller');
  assert.deepEqual(events, ['body', 'caller']);
  assert.ok(result instanceof Promise);
  assert.notEqual(result, source.promise);
  source.resolve(7);
  assert.equal(await result, 7);
});

test('native async rejects body throws while argument evaluation can throw before invocation', async () => {
  const reason = new Error('body');
  async function fail() { throw reason; }
  let task;
  assert.doesNotThrow(() => { task = fail(); });
  await assert.rejects(task, error => error === reason);
  let entered = false;
  async function echo(value) { entered = true; return value; }
  assert.throws(() => echo(JSON.parse('{')), SyntaxError);
  assert.equal(entered, false);
});

test('await of a plain value resumes after the current synchronous caller', async () => {
  const events = [];
  async function calculate() {
    events.push('before');
    const value = await 2;
    events.push('after');
    return value + 1;
  }
  const result = calculate();
  events.push('caller');
  assert.deepEqual(events, ['before', 'caller']);
  assert.equal(await result, 3);
  assert.deepEqual(events, ['before', 'caller', 'after']);
});

test('serial await delays the second factory while all registers independent work together', async () => {
  const starts = [];
  const first = deferred();
  const second = deferred();
  const secondStarted = deferred();
  const runFirst = () => { starts.push('A'); return first.promise; };
  const runSecond = () => { starts.push('B'); secondStarted.resolve(); return second.promise; };
  async function serial() { return [await runFirst(), await runSecond()]; }
  const result = serial();
  assert.deepEqual(starts, ['A']);
  first.resolve('a');
  await secondStarted.promise;
  assert.deepEqual(starts, ['A', 'B']);
  second.resolve('b');
  assert.deepEqual(await result, ['a', 'b']);

  starts.length = 0;
  const independentFirst = deferred();
  const independentSecond = deferred();
  const run = (label, item) => { starts.push(label); return item.promise; };
  const grouped = Promise.all([run('A', independentFirst), run('B', independentSecond)]);
  assert.deepEqual(starts, ['A', 'B']);
  independentSecond.resolve('b');
  independentFirst.resolve('a');
  assert.deepEqual(await grouped, ['a', 'b']);
});

test('return await keeps a later rejection inside the local catch boundary', async () => {
  const reason = new Error('original');
  async function direct(task) {
    try { return task; }
    catch { return 'local recovery'; }
  }
  async function contextual(task) {
    try { return await task; }
    catch (error) { throw new Error('context', { cause: error }); }
  }
  await assert.rejects(direct(Promise.reject(reason)), error => error === reason);
  await assert.rejects(contextual(Promise.reject(reason)), error => error.message === 'context' && error.cause === reason);
});

test('async filter changes predicate semantics and requires an explicit results phase', async () => {
  const values = [1, 2, 3];
  assert.deepEqual(values.filter(async value => value > 1), values);
  const records = await Promise.all(values.map(async value => ({ value, keep: value > 1 })));
  assert.deepEqual(records.filter(record => record.keep).map(record => record.value), [2, 3]);
});

test('awaited finally cleanup remains part of the returned completion boundary', async () => {
  const cleanup = deferred();
  const cleanupStarted = deferred();
  let completed = false;
  async function execute() {
    try { return 'saved'; }
    finally { cleanupStarted.resolve(); await cleanup.promise; }
  }
  const result = execute();
  result.then(() => { completed = true; });
  await cleanupStarted.promise;
  assert.equal(completed, false);
  cleanup.resolve();
  assert.equal(await result, 'saved');
  assert.equal(completed, true);
});
