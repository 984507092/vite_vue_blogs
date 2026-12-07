export function curryN(arity, fn, received = []) {
  if (!Number.isSafeInteger(arity) || arity < 0 || typeof fn !== 'function') throw new TypeError('Invalid curry contract');
  return (...values) => {
    const all = received.concat(values);
    return all.length >= arity ? fn(...all) : curryN(arity, fn, all);
  };
}

export function composeTraits(...traits) {
  const descriptors = Object.create(null);
  for (const trait of traits) {
    for (const key of Reflect.ownKeys(trait)) {
      if (Object.hasOwn(descriptors, key)) throw new Error('Trait conflict: ' + String(key));
      descriptors[key] = Object.getOwnPropertyDescriptor(trait, key);
    }
  }
  return Object.create(null, descriptors);
}

export function runGenerator(factory, { maximumSteps = 1000 } = {}) {
  if (!Number.isSafeInteger(maximumSteps) || maximumSteps < 1) return Promise.reject(new RangeError('Invalid step budget'));
  return new Promise((resolve, reject) => {
    let iterator;
    let steps = 0;
    try { iterator = factory(); } catch (error) { reject(error); return; }
    function step(method, input) {
      let result;
      try {
        if (++steps > maximumSteps) {
          iterator.return?.();
          throw new RangeError('Generator step budget exceeded');
        }
        result = iterator[method](input);
        if (result === null || typeof result !== 'object') throw new TypeError('Iterator result must be an object');
      } catch (error) { reject(error); return; }
      if (result.done) { resolve(result.value); return; }
      Promise.resolve(result.value).then(value => step('next', value), error => step('throw', error));
    }
    step('next');
  });
}

export function* zip(left, right) {
  const a = left[Symbol.iterator]();
  const b = right[Symbol.iterator]();
  try {
    while (true) {
      const x = a.next();
      const y = b.next();
      if (x.done || y.done) return;
      yield [x.value, y.value];
    }
  } finally {
    try { a.return?.(); } finally { b.return?.(); }
  }
}

export function encodePacket(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffff) throw new RangeError('Value must be uint16');
  const bytes = new Uint8Array(4);
  const view = new DataView(bytes.buffer);
  view.setUint8(0, 1);
  view.setUint8(1, 2);
  view.setUint16(2, value, false);
  return bytes;
}

export function decodePacket(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength !== 4) throw new RangeError('Four bytes required');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint8(0) !== 1 || view.getUint8(1) !== 2) throw new TypeError('Unsupported header');
  return view.getUint16(2, false);
}

export async function collectAsync(source, maximum) {
  if (!Number.isSafeInteger(maximum) || maximum < 0) throw new RangeError('Invalid result budget');
  const result = [];
  for await (const value of source) {
    if (result.length === maximum) throw new RangeError('Too many results');
    result.push(value);
  }
  return result;
}
