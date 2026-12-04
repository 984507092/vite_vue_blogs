import test from 'node:test';
import assert from 'node:assert/strict';
import { LearningPromise } from '../src/promise.mjs';
import { deepClone } from '../src/clone.mjs';
import { Emitter } from '../src/emitter.mjs';
import { reactive, effect } from '../src/reactive.mjs';
import { createStore } from '../src/store.mjs';
import { fetchJson, HttpError } from '../src/request.mjs';
import { matchRoute, createRouter } from '../src/router.mjs';

test('Promise链异步执行、传播值与异常', async () => {
  const events = [];
  const result = new LearningPromise(resolve => { events.push('executor'); resolve(2); });
  const chained = result.then(value => { events.push('then'); return value + 1; });
  events.push('sync');
  assert.equal(await chained, 3);
  assert.deepEqual(events, ['executor', 'sync', 'then']);
  assert.equal(await result.then(() => { throw new Error('bad'); }).catch(error => error.message), 'bad');
});

test('Promise同化thenable、只结算一次与自循环拒绝', async () => {
  const value = new LearningPromise((resolve, reject) => {
    resolve({ then(fulfill, fail) { fulfill(7); fail(new Error('ignored')); } });
    reject(new Error('ignored'));
  });
  assert.equal(await value, 7);
  let chained;
  chained = LearningPromise.resolve(1).then(() => chained);
  await assert.rejects(Promise.resolve(chained), TypeError);
});

test('Promise.all顺序与finally保留值和错误', async () => {
  const slow = new LearningPromise(resolve => setTimeout(() => resolve('slow'), 5));
  assert.deepEqual(await LearningPromise.all([slow, 2]), ['slow', 2]);
  assert.deepEqual(await LearningPromise.all([]), []);
  assert.equal(await LearningPromise.resolve(3).finally(() => 9), 3);
  await assert.rejects(Promise.resolve(LearningPromise.reject(new Error('reason')).finally(() => {})), /reason/);
});

test('Promise采用尚未完成的结果后锁定解析方向', async () => {
  let finish;
  const result = new LearningPromise((resolve, reject) => {
    resolve({ then(fulfill) { finish = fulfill; } });
    reject(new Error('不能抢占'));
  });
  await Promise.resolve();
  finish(9);
  assert.equal(await result, 9);
});

test('Promise读取then异常与通知后抛错分别处理', async () => {
  const failure = new Error('getter failure');
  const broken = Object.defineProperty({}, 'then', { get() { throw failure; } });
  await assert.rejects(Promise.resolve(LearningPromise.resolve(broken)), error => error === failure);
  const result = LearningPromise.resolve({ then(fulfill) { fulfill('first'); throw new Error('ignored'); } });
  assert.equal(await result, 'first');
  await assert.rejects(Promise.resolve(LearningPromise.reject(failure).then()), error => error === failure);
});

test('Promise finally等待清理并传播异步清理失败', async () => {
  let finish;
  let completed = false;
  const cleanup = new LearningPromise(resolve => { finish = resolve; });
  const result = LearningPromise.resolve('original').finally(() => cleanup);
  result.then(() => { completed = true; });
  await Promise.resolve();
  assert.equal(completed, false);
  finish('ignored');
  assert.equal(await result, 'original');
  await assert.rejects(Promise.resolve(LearningPromise.resolve('original')
    .finally(() => LearningPromise.reject(new Error('cleanup failure')))), /cleanup failure/);
});

test('深拷贝保留环、共享引用、symbol与描述符', () => {
  const symbol = Symbol('key');
  const child = { value: 1 };
  const original = { first: child, second: child, [symbol]: { count: 2 } };
  original.self = original;
  Object.defineProperty(original, 'hidden', { value: { ok: true }, enumerable: false });
  const cloned = deepClone(original);
  assert.notEqual(cloned, original);
  assert.equal(cloned.self, cloned);
  assert.equal(cloned.first, cloned.second);
  assert.notEqual(cloned.first, child);
  assert.notEqual(cloned[symbol], original[symbol]);
  assert.equal(Object.getOwnPropertyDescriptor(cloned, 'hidden').enumerable, false);
});

test('深拷贝Map Set Date与typedarray缓冲关系', () => {
  const buffer = new ArrayBuffer(8);
  const original = { map: new Map([['a', { n: 1 }]]), set: new Set([{ n: 2 }]), date: new Date(0), first: new Uint8Array(buffer), second: new DataView(buffer) };
  const cloned = deepClone(original);
  assert.notEqual(cloned.map.get('a'), original.map.get('a'));
  assert.equal(cloned.date.getTime(), 0);
  assert.equal(cloned.first.buffer, cloned.second.buffer);
  assert.notEqual(cloned.first.buffer, buffer);
  assert.throws(() => deepClone(new WeakMap()), TypeError);
});

test('Emitter once在递归emit前移除，取消监听不泄漏', () => {
  const emitter = new Emitter();
  let count = 0;
  emitter.once('tick', () => { count += 1; emitter.emit('tick'); });
  emitter.emit('tick');
  assert.equal(count, 1);
  const stop = emitter.on('tick', () => { count += 1; });
  stop(); emitter.emit('tick');
  assert.equal(count, 1);
  assert.equal(emitter.listenerCount('tick'), 0);
});

test('响应式依赖分支清理与stop', () => {
  const state = reactive({ enabled: true, first: 1, second: 2 });
  let result, calls = 0;
  const runner = effect(() => { calls += 1; result = state.enabled ? state.first : state.second; });
  state.enabled = false;
  state.first = 9;
  assert.equal(calls, 2);
  assert.equal(result, 2);
  state.second = 3;
  assert.equal(result, 3);
  runner.stop(); state.second = 4;
  assert.equal(result, 3);
});

test('停止后手动执行响应函数不会重新订阅', () => {
  const state = reactive({ value: 1 });
  let result;
  let calls = 0;
  const runner = effect(() => { calls += 1; result = state.value; });
  runner.stop();
  state.value = 2;
  runner();
  assert.equal(result, 2);
  assert.equal(calls, 2);
  state.value = 3;
  assert.equal(calls, 2);
});

test('store不可变快照、动作校验和取消订阅', () => {
  const store = createStore();
  let notifications = 0;
  const stop = store.subscribe(() => { notifications += 1; });
  store.dispatch({ type: 'add', id: 'a', title: ' closure ' });
  const before = store.getState();
  store.dispatch({ type: 'toggle', id: 'a' });
  assert.equal(before[0].done, false);
  assert.equal(store.getState()[0].done, true);
  assert.throws(() => { before[0].title = 'hack'; }, TypeError);
  assert.throws(() => store.dispatch({ type: 'add', id: 'a', title: 'duplicate' }), TypeError);
  stop(); store.dispatch({ type: 'remove', id: 'a' });
  assert.equal(notifications, 2);
});

test('fetch包装区分HTTP、类型和响应大小', async () => {
  assert.deepEqual(await fetchJson('/test', { fetcher: async () => new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } }) }), { ok: true });
  await assert.rejects(fetchJson('/test', { fetcher: async () => new Response('', { status: 404 }) }), HttpError);
  await assert.rejects(fetchJson('/test', { fetcher: async () => new Response('hello') }), /JSON/);
  await assert.rejects(fetchJson('/test', { maxBytes: 2, fetcher: async () => new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } }) }), /限额/);
});

test('fetch取消与超时传播', async () => {
  const fetcher = (url, { signal }) => new Promise((resolve, reject) => {
    if (signal.aborted) reject(signal.reason);
    else signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  await assert.rejects(fetchJson('/slow', { fetcher, timeout: 5 }), error => error.name === 'TimeoutError');
  const controller = new AbortController(); controller.abort();
  await assert.rejects(fetchJson('/abort', { fetcher, signal: controller.signal }), error => error.name === 'AbortError');
});

test('路由未知页与监听清理', () => {
  assert.equal(matchRoute('#/done').filter, 'done');
  assert.equal(matchRoute('#/unknown').name, 'not-found');
  const browser = new EventTarget(); browser.location = { hash: '#/' };
  const routes = [];
  const stop = createRouter(browser, route => routes.push(route.name));
  browser.location.hash = '#/done'; browser.dispatchEvent(new Event('hashchange'));
  stop(); browser.location.hash = '#/'; browser.dispatchEvent(new Event('hashchange'));
  assert.deepEqual(routes, ['all', 'done']);
});
