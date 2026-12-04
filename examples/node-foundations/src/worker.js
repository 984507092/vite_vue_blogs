import { parentPort, threadId, workerData } from 'node:worker_threads';

if (!Number.isSafeInteger(workerData.maximum) || workerData.maximum < 1 || workerData.maximum > 20000000) throw new TypeError('maximum需要1到20000000的整数');
workerData.label = 'worker';
let sum = 0;
for (let value = 1; value <= workerData.maximum; value += 1) sum += value;
parentPort.postMessage({ sum, threadId, label: workerData.label });
