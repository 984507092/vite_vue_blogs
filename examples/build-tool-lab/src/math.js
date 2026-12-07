export function total(values) {
  if (!Array.isArray(values) || !values.every(value => typeof value === 'number' && Number.isFinite(value))) {
    throw new TypeError('Expected finite numbers');
  }
  return values.reduce((sum, value) => sum + value, 0);
}
