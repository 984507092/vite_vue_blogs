import test from 'node:test';
import assert from 'node:assert/strict';
import { collectAsync, composeTraits, curryN, decodePacket, encodePacket, runGenerator, zip } from '../lessons/modern-tools.mjs';

test('curry branches preserve independent argument collections', () => {
  const sum = curryN(3, (a, b, c) => a + b + c);
  const withOne = sum(1);
  assert.equal(withOne(2)(3), 6);
  assert.equal(withOne(4, 5), 10);
  assert.equal(curryN(0, () => 'empty')(), 'empty');
  assert.throws(() => curryN(-1, () => 1), TypeError);
});

test('trait composition preserves getters without executing them and rejects symbol conflicts', () => {
  let reads = 0;
  const symbol = Symbol('action');
  const behavior = composeTraits({ get label() { reads += 1; return this.name; } }, { [symbol]() { return 7; } });
  assert.equal(reads, 0);
  const instance = Object.assign(Object.create(behavior), { name: 'notes' });
  assert.equal(instance.label, 'notes');
  assert.equal(reads, 1);
  assert.equal(instance[symbol](), 7);
  assert.throws(() => composeTraits({ [symbol]: 1 }, { [symbol]: 2 }), /conflict/);
});

test('runner adopts values, injects rejection and retains the final return promise', async () => {
  const reason = new Error('source');
  const result = await runGenerator(function* () {
    const first = yield 2;
    try { yield Promise.reject(reason); }
    catch (error) { assert.equal(error, reason); }
    return Promise.resolve(first + 3);
  });
  assert.equal(result, 5);
  await assert.rejects(runGenerator(function* () { yield Promise.reject(reason); }), error => error === reason);
  await assert.rejects(runGenerator(() => { throw reason; }), error => error === reason);
});

test('runner enforces a step budget and closes an entered generator', async () => {
  let closed = 0;
  await assert.rejects(runGenerator(function* () {
    try { while (true) yield 1; } finally { closed += 1; }
  }, { maximumSteps: 3 }), /step budget/);
  assert.equal(closed, 1);
  await assert.rejects(runGenerator(() => ({ next: () => null })), /result must be an object/);
});

test('zip uses the shortest policy and closes both sources after an early break', () => {
  const closed = [];
  function* source(name) { try { yield 1; yield 2; } finally { closed.push(name); } }
  for (const pair of zip(source('left'), source('right'))) { assert.deepEqual(pair, [1, 1]); break; }
  assert.deepEqual(closed, ['left', 'right']);
  assert.deepEqual([...zip(['a', 'b'], [1])], [['a', 1]]);
});

test('binary packets honor byte offsets, byte order and strict numeric ranges', () => {
  for (const value of [0, 0x1234, 0xffff]) assert.equal(decodePacket(encodePacket(value)), value);
  const larger = new Uint8Array([9, 1, 2, 0x12, 0x34, 9]);
  assert.equal(decodePacket(larger.subarray(1, 5)), 0x1234);
  assert.throws(() => encodePacket(-1), RangeError);
  assert.throws(() => encodePacket(65536), RangeError);
  assert.throws(() => decodePacket(new Uint8Array([2, 2, 0, 0])), /Unsupported/);
  assert.throws(() => decodePacket(new Uint8Array(3)), RangeError);
});

test('bounded asynchronous collection awaits values and closes on excess results', async () => {
  let closed = 0;
  async function* source() { try { yield 1; yield 2; yield 3; } finally { closed += 1; } }
  await assert.rejects(collectAsync(source(), 2), /Too many/);
  assert.equal(closed, 1);
  assert.deepEqual(await collectAsync([Promise.resolve('a'), Promise.resolve('b')], 2), ['a', 'b']);
});
