const { fail } = require('./errors.cjs');
function object(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(422, 'VALIDATION', 'Expected a JSON object');
  if (Object.keys(value).some(key => !keys.includes(key))) fail(422, 'VALIDATION', 'Unknown property');
}
function createInput(value) {
  object(value, ['items']);
  if (!Array.isArray(value.items) || value.items.length < 1 || value.items.length > 10) fail(422, 'VALIDATION', 'items requires 1..10 entries');
  const seen = new Set();
  const items = value.items.map(item => {
    object(item, ['skuId', 'quantity']);
    if (typeof item.skuId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.skuId)) fail(422, 'VALIDATION', 'Invalid sku');
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) fail(422, 'VALIDATION', 'quantity requires an integer 1..100');
    if (seen.has(item.skuId)) fail(422, 'VALIDATION', 'Duplicate sku');
    seen.add(item.skuId);
    return { skuId: item.skuId, quantity: item.quantity };
  });
  items.sort((a, b) => a.skuId < b.skuId ? -1 : a.skuId > b.skuId ? 1 : 0);
  return { items };
}
function idempotencyKey(value) {
  if (typeof value !== 'string' || !/^[\x21-\x7e]{1,128}$/.test(value)) fail(422, 'VALIDATION', 'Idempotency-Key requires 1..128 visible ASCII characters');
  return value;
}
function commandInput(value) {
  object(value, ['expectedVersion']);
  if (!Number.isSafeInteger(value.expectedVersion) || value.expectedVersion < 1) fail(422, 'VALIDATION', 'expectedVersion requires a positive safe integer');
  return value.expectedVersion;
}
function listInput(value = {}) {
  object(value, ['page', 'pageSize']);
  function integer(raw, fallback, max) {
    if (raw === undefined) return fallback;
    if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) fail(422, 'VALIDATION', 'Invalid pagination');
    const n = Number(raw);
    if (!Number.isSafeInteger(n) || n > max) fail(422, 'VALIDATION', 'Pagination out of range');
    return n;
  }
  return { page: integer(value.page, 1, 10000), pageSize: integer(value.pageSize, 20, 100) };
}
module.exports = { object, createInput, idempotencyKey, commandInput, listInput };
