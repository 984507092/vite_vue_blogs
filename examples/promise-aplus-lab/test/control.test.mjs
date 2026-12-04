import test from 'node:test';
import assert from 'node:assert/strict';
import { delay, withDeadline, mapLimit } from '../src/control.mjs';

test('delay处理预取消与等待中取消', async () => {
  const before = new AbortController();
  before.abort(new Error('before'));
  await assert.rejects(delay(10, { signal: before.signal }), /before/);
  const during = new AbortController();
  const task = delay(1000, { signal: during.signal });
  during.abort(new Error('during'));
  await assert.rejects(task, /during/);
  assert.equal(await delay(0, { value: 'done' }), 'done');
});

test('deadline超时通知工作取消，正常完成与外部取消保持原原因', async () => {
  let innerSignal;
  await assert.rejects(withDeadline(signal => {
    innerSignal = signal;
    return delay(1000, { signal });
  }, { timeoutMs: 5 }), error => error.name === 'TimeoutError');
  assert.equal(innerSignal.aborted, true);
  assert.equal(await withDeadline(() => Promise.resolve('ok'), { timeoutMs: 100 }), 'ok');
  const controller = new AbortController();
  const reason = new Error('user canceled');
  controller.abort(reason);
  await assert.rejects(withDeadline(() => assert.fail('must not start'), { timeoutMs: 100, signal: controller.signal }), error => error === reason);
});

test('并发池不超限、保存输入顺序并在失败后停止领取', async () => {
  let active = 0;
  let peak = 0;
  const values = await mapLimit([3, 1, 2], 2, async value => {
    active += 1;
    peak = Math.max(peak, active);
    try { return await delay(value, { value: value * 2 }); }
    finally { active -= 1; }
  });
  assert.deepEqual(values, [6, 2, 4]);
  assert.equal(peak, 2);
  const started = [];
  await assert.rejects(mapLimit([0, 1, 2, 3], 1, async value => {
    started.push(value);
    if (value === 1) throw new Error('stop');
    return value;
  }), /stop/);
  assert.deepEqual(started, [0, 1]);
  await assert.rejects(mapLimit([], 0, value => value), RangeError);
});

test('deadline调用后同步取消会阻止尚未启动的factory', async () => {
  let started = false;
  const controller = new AbortController();
  const reason = new Error('canceled before factory');
  const task = withDeadline(() => { started = true; return 1; }, { signal: controller.signal });
  controller.abort(reason);
  await assert.rejects(task, error => error === reason);
  assert.equal(started, false);
});

test('并发池展开输入期间取消不会启动mapper', async () => {
  let started = false;
  const controller = new AbortController();
  const reason = new Error('canceled while iterating');
  function* values() { controller.abort(reason); yield 1; }
  await assert.rejects(mapLimit(values(), 1, value => {
    started = true;
    return value;
  }, { signal: controller.signal }), error => error === reason);
  assert.equal(started, false);
});
