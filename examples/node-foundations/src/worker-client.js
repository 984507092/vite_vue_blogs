import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';

export async function requestWorker(payload, { signal, timeoutMs = 2000, transferList = [], onStarted } = {}) {
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647) {
    throw new RangeError('timeoutMs must be a positive timer interval');
  }
  if (!Array.isArray(transferList)) throw new TypeError('transferList must be an array');
  if (onStarted !== undefined && typeof onStarted !== 'function') throw new TypeError('onStarted must be callable');
  signal?.throwIfAborted();
  const taskId = randomUUID();
  const worker = new Worker(new URL('./message-worker.js', import.meta.url));
  let exited = false;
  let packet;
  let workerError;
  let resolveExit;
  const exitObserved = new Promise(resolve => { resolveExit = resolve; });
  let fail;
  const completion = new Promise((resolve, reject) => {
    fail = reject;
    worker.once('exit', code => {
      exited = true;
      resolveExit(code);
      if (workerError) reject(workerError);
      else if (code !== 0) reject(new Error('Worker exited with code ' + code));
      else if (!packet) reject(new Error('Worker exited without a result'));
      else resolve({ ...packet, exitCode: code });
    });
  });
  const onError = error => { workerError = error; fail(error); };
  const onMessage = message => {
    if (!message || message.taskId !== taskId) { fail(new Error('Worker taskId mismatch')); return; }
    if (message.kind === 'started') {
      try { onStarted?.(); } catch (error) { fail(error); }
      return;
    }
    if (message.kind !== 'result' || packet || !Number.isInteger(message.workerThreadId)) {
      fail(new Error('Invalid worker result'));
      return;
    }
    packet = { taskId, workerThreadId: message.workerThreadId, data: message.data };
  };
  const onAbort = () => fail(signal.reason);
  worker.on('error', onError);
  worker.on('message', onMessage);
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => fail(new DOMException('Worker deadline exceeded', 'TimeoutError')), timeoutMs);
  try {
    if (signal?.aborted) onAbort();
    else {
      try { worker.postMessage({ taskId, payload }, transferList); }
      catch (error) { fail(error); }
    }
    return await completion;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
    try {
      if (!exited) await worker.terminate();
      await exitObserved;
    } finally {
      worker.removeListener('error', onError);
      worker.removeListener('message', onMessage);
    }
  }
}
