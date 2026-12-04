import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { io } from 'socket.io-client';
import { createLab, TickService } from './app.js';

test('real Socket.IO gateway authenticates and exchanges an application event', async context => {
  const app = await createLab(); await app.listen(0, '127.0.0.1');
  context.after(() => app.close());
  const client = io(await app.getUrl(), { transports: ['websocket'], auth: { token: 'local-websocket-lesson' }, reconnection: false });
  context.after(() => { client.disconnect(); });
  const result = await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('websocket timeout')), 2000);
    client.on('connect', () => client.emit('echo', { text: 'Nest realtime' }));
    client.on('echo-result', value => { clearTimeout(deadline); resolve(value); });
    client.on('connect_error', reject);
  });
  assert.deepEqual(result, { userId: 'alice', text: 'Nest realtime' });
});

test('Nest scheduled interval runs and application close stops its timer', async () => {
  const app = await createLab(); await app.init();
  const ticks = app.get(TickService);
  await delay(150);
  assert.ok(ticks.count >= 1);
  await app.close();
  const stopped = ticks.count;
  await delay(100);
  assert.equal(ticks.count, stopped);
});
