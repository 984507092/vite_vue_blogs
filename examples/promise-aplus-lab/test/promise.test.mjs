import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { CoursePromise } = require('../src/promise.cjs');

function deferred() {
  let resolve;
  let reject;
  const promise = new CoursePromise((fulfill, fail) => { resolve = fulfill; reject = fail; });
  return { promise, resolve, reject };
}

test('executor同步、反应异步、多个处理器保持登记顺序', async () => {
  const events = [];
  const promise = new CoursePromise(resolve => { events.push('executor'); resolve(1); });
  const first = promise.then(value => { events.push('first'); return value + 1; });
  const second = promise.then(() => events.push('second'));
  events.push('sync');
  assert.deepEqual(events, ['executor', 'sync']);
  assert.equal(await first, 2);
  await second;
  assert.deepEqual(events, ['executor', 'sync', 'first', 'second']);
});

test('首次resolve锁定采用方向并采用嵌套thenable', async () => {
  const source = deferred();
  const result = new CoursePromise((resolve, reject) => {
    resolve(source.promise);
    reject(new Error('ignored'));
    throw new Error('ignored executor error');
  });
  source.resolve({ then(done) { done(7); } });
  assert.equal(await result, 7);
});

test('then属性只读一次、保持接收者、忽略后续通知和异常', async () => {
  let reads = 0;
  const thenable = {
    marker: 9,
    get then() {
      reads += 1;
      return function (resolve, reject) {
        assert.equal(this, thenable);
        resolve(this.marker);
        reject(new Error('ignored'));
        throw new Error('also ignored');
      };
    },
  };
  assert.equal(await CoursePromise.resolve(thenable), 9);
  assert.equal(reads, 1);
});

test('getter异常、缺省处理器与自解析拒绝保留正确错误', async () => {
  const reason = new Error('getter failed');
  const broken = Object.defineProperty({}, 'then', { get() { throw reason; } });
  await assert.rejects(Promise.resolve(CoursePromise.resolve(broken)), error => error === reason);
  await assert.rejects(Promise.resolve(CoursePromise.reject(reason).then()), error => error === reason);
  let child;
  child = CoursePromise.resolve(1).then(() => child);
  await assert.rejects(Promise.resolve(child), TypeError);
});

test('catch恢复与finally等待清理后保留原结果', async () => {
  assert.equal(await CoursePromise.reject('bad').catch(reason => reason + ':recovered'), 'bad:recovered');
  const cleanup = deferred();
  let completed = false;
  const result = CoursePromise.resolve('value').finally(() => cleanup.promise);
  result.then(() => { completed = true; });
  await Promise.resolve();
  assert.equal(completed, false);
  cleanup.resolve('ignored');
  assert.equal(await result, 'value');
  await assert.rejects(Promise.resolve(CoursePromise.resolve(1).finally(() => CoursePromise.reject(new Error('cleanup')))), /cleanup/);
});

test('组合器按输入顺序、空输入和拒绝聚合契约工作', async () => {
  const first = deferred();
  const second = deferred();
  const all = CoursePromise.all([first.promise, second.promise, 3]);
  second.resolve('second');
  first.resolve('first');
  assert.deepEqual(await all, ['first', 'second', 3]);
  assert.deepEqual(await CoursePromise.all([]), []);
  assert.deepEqual(await CoursePromise.allSettled([1, CoursePromise.reject('failure')]),
    [{ status: 'fulfilled', value: 1 }, { status: 'rejected', reason: 'failure' }]);
  assert.equal(await CoursePromise.race([CoursePromise.resolve('winner')]), 'winner');
  assert.equal(await CoursePromise.any([CoursePromise.reject('no'), 2]), 2);
  await assert.rejects(Promise.resolve(CoursePromise.any([])), error => error instanceof AggregateError && error.errors.length === 0);
  await assert.rejects(Promise.resolve(CoursePromise.all(null)), TypeError);
  let raceSettled = false;
  CoursePromise.race([]).then(() => { raceSettled = true; }, () => { raceSettled = true; });
  await Promise.resolve();
  assert.equal(raceSettled, false);
});

test('thenable调用安排异步且处理深层采用避免同步爆栈', async () => {
  const events = [];
  const adopted = CoursePromise.resolve({ then(resolve) { events.push('adopt'); resolve(1); } });
  events.push('sync');
  assert.equal(await adopted, 1);
  assert.deepEqual(events, ['sync', 'adopt']);
  let value = 'end';
  for (let index = 0; index < 5000; index += 1) {
    const next = value;
    value = { then(resolve) { resolve(next); } };
  }
  assert.equal(await CoursePromise.resolve(value), 'end');
});
