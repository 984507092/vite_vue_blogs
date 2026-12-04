import { isMainThread, parentPort, threadId } from 'node:worker_threads';
import { incrementCount } from './worker-state.js';

if (isMainThread || !parentPort) throw new Error('message-worker.js must run as a Worker entry');

parentPort.once('message', message => {
  if (!message || typeof message.taskId !== 'string' || !message.payload) {
    throw new TypeError('Invalid worker message');
  }
  const { taskId, payload } = message;
  parentPort.postMessage({ kind: 'started', taskId });
  if (payload.operation === 'throw') throw new Error('deliberate worker failure');
  if (payload.operation === 'exit') process.exit(0);
  if (payload.operation === 'wait') {
    setInterval(() => {}, 1000);
    return;
  }
  let data;
  let transferList = [];
  if (payload.operation === 'inspect') {
    if (!payload.note || typeof payload.note !== 'object') throw new TypeError('note must be an object');
    payload.note.title = 'worker title';
    data = { pid: process.pid, isMainThread, moduleCount: incrementCount(), note: payload.note };
  } else if (payload.operation === 'buffer') {
    if (!(payload.buffer instanceof ArrayBuffer) || payload.buffer.byteLength === 0) {
      throw new TypeError('buffer must be a nonempty ArrayBuffer');
    }
    const bytes = new Uint8Array(payload.buffer);
    bytes[0] = (bytes[0] + 1) % 256;
    data = { buffer: payload.buffer };
    transferList = [payload.buffer];
  } else {
    throw new TypeError('Unknown worker operation');
  }
  parentPort.postMessage({ kind: 'result', taskId, workerThreadId: threadId, data }, transferList);
  parentPort.close();
});
