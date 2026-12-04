function validateDuration(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0 || milliseconds > 2_147_483_647) {
    throw new RangeError('duration must be a finite nonnegative timer interval');
  }
}

export function delay(milliseconds, { signal, value } = {}) {
  return new Promise((resolve, reject) => {
    validateDuration(milliseconds);
    if (signal?.aborted) { reject(signal.reason); return; }
    const cleanup = () => signal?.removeEventListener('abort', abort);
    const timer = setTimeout(() => { cleanup(); resolve(value); }, milliseconds);
    const abort = () => { clearTimeout(timer); cleanup(); reject(signal.reason); };
    signal?.addEventListener('abort', abort, { once: true });
  });
}

export async function withDeadline(factory, { timeoutMs = 1000, signal } = {}) {
  validateDuration(timeoutMs);
  if (typeof factory !== 'function') throw new TypeError('factory must be callable');
  if (signal?.aborted) throw signal.reason;
  const controller = new AbortController();
  const externalAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', externalAbort, { once: true });
  let abortHandler;
  const interrupted = new Promise((resolve, reject) => {
    abortHandler = () => reject(controller.signal.reason);
    controller.signal.addEventListener('abort', abortHandler, { once: true });
  });
  const timer = setTimeout(() => controller.abort(new DOMException('Deadline exceeded', 'TimeoutError')), timeoutMs);
  try {
    return await Promise.race([Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return factory(controller.signal);
    }), interrupted]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', externalAbort);
    controller.signal.removeEventListener('abort', abortHandler);
  }
}

export async function mapLimit(iterable, limit, mapper, { signal } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be a positive integer');
  if (typeof mapper !== 'function') throw new TypeError('mapper must be callable');
  if (signal?.aborted) throw signal.reason;
  const values = [...iterable];
  signal?.throwIfAborted();
  const results = new Array(values.length);
  const controller = new AbortController();
  const externalAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', externalAbort, { once: true });
  let cursor = 0;
  let failed = false;
  let failure;
  async function worker() {
    while (!controller.signal.aborted && !failed) {
      const index = cursor;
      if (index >= values.length) return;
      cursor += 1;
      try { results[index] = await mapper(values[index], index, controller.signal); }
      catch (error) {
        if (!failed) { failed = true; failure = error; controller.abort(error); }
      }
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
    if (failed) throw failure;
    if (controller.signal.aborted) throw controller.signal.reason;
    return results;
  } finally {
    signal?.removeEventListener('abort', externalAbort);
  }
}
