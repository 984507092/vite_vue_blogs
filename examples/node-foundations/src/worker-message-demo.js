import { isMainThread, threadId } from 'node:worker_threads';
import { requestWorker } from './worker-client.js';
import { incrementCount, readCount } from './worker-state.js';

incrementCount();
incrementCount();
const note = { title: 'main title' };
const clone = await requestWorker({ operation: 'inspect', note });
const buffer = new Uint8Array([9, 10]).buffer;
const transferred = await requestWorker({ operation: 'buffer', buffer }, { transferList: [buffer] });
console.log(JSON.stringify({
  main: { pid: process.pid, isMainThread, threadId, moduleCount: readCount(), note },
  worker: clone,
  transferred: { senderBytes: buffer.byteLength, resultBytes: [...new Uint8Array(transferred.data.buffer)] },
}, null, 2));
