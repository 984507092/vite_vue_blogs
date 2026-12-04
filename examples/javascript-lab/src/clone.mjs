export function deepClone(value, seen = new WeakMap()) {
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return seen.get(value);
  if (value instanceof WeakMap || value instanceof WeakSet || value instanceof Promise) {
    throw new TypeError('不支持克隆弱集合或Promise');
  }
  if (value instanceof Date) {
    const result = new Date(value.getTime());
    seen.set(value, result);
    return result;
  }
  if (value instanceof RegExp) {
    const result = new RegExp(value.source, value.flags);
    result.lastIndex = value.lastIndex;
    seen.set(value, result);
    return result;
  }
  if (value instanceof ArrayBuffer) {
    const result = value.slice(0);
    seen.set(value, result);
    return result;
  }
  if (ArrayBuffer.isView(value)) {
    const buffer = deepClone(value.buffer, seen);
    const result = value instanceof DataView
      ? new DataView(buffer, value.byteOffset, value.byteLength)
      : new value.constructor(buffer, value.byteOffset, value.length);
    seen.set(value, result);
    return result;
  }
  if (value instanceof Map) {
    const result = new Map();
    seen.set(value, result);
    value.forEach((item, key) => result.set(deepClone(key, seen), deepClone(item, seen)));
    return result;
  }
  if (value instanceof Set) {
    const result = new Set();
    seen.set(value, result);
    value.forEach(item => result.add(deepClone(item, seen)));
    return result;
  }
  const prototype = Object.getPrototypeOf(value);
  if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
    throw new TypeError('仅支持普通对象，不克隆自定义实例');
  }
  const result = Array.isArray(value) ? [] : Object.create(prototype);
  seen.set(value, result);
  for (const key of Reflect.ownKeys(value)) {
    if (Array.isArray(value) && key === 'length') continue;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if ('value' in descriptor) descriptor.value = deepClone(descriptor.value, seen);
    Object.defineProperty(result, key, descriptor);
  }
  return result;
}
