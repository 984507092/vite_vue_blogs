import { Worker, isMainThread } from 'node:worker_threads';
import { pathToFileURL } from 'node:url';

export function calculateInWorker(input) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { workerData: input });
    let result;
    worker.once('message', value => { result = value; });
    worker.once('error', reject);
    worker.once('exit', code => {
      if (code !== 0) reject(new Error(`worker退出码${code}`));
      else if (!result) reject(new Error('worker没有返回结果'));
      else resolve(result);
    });
  });
}

if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log({ mainThread: isMainThread, result: await calculateInWorker({ maximum: 1000000, label: 'main' }) });
}
