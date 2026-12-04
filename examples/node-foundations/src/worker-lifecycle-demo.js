import { requestWorker } from './worker-client.js';

const statuses = [];
await requestWorker({ operation: 'inspect', note: { title: 'main title' } });
statuses.push('success');
for (const [operation, label] of [['throw', 'worker-error'], ['exit', 'missing-result']]) {
  try { await requestWorker({ operation }); }
  catch { statuses.push(label); }
}
const controller = new AbortController();
try {
  await requestWorker({ operation: 'wait' }, {
    signal: controller.signal,
    onStarted() { controller.abort(new Error('canceled')); },
  });
} catch (error) { statuses.push(error.message); }
try { await requestWorker({ operation: 'wait' }, { timeoutMs: 100 }); }
catch (error) { statuses.push(error.name); }
try { await requestWorker({ operation: 'inspect', note: { callback() {} } }); }
catch (error) { statuses.push(error.name); }
console.log(JSON.stringify({ statuses }));
