export function parseMoney(input) {
  if (typeof input !== 'string' || input.length > 80 || !/^-?(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(input)) throw new TypeError('金额需要规范十进制字符串，最多两位小数');
  const negative = input.startsWith('-');
  const [whole, fraction = ''] = (negative ? input.slice(1) : input).split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (negative && cents === 0n) throw new TypeError('金额不接受负零');
  return negative ? -cents : cents;
}

export function formatMoney(cents) {
  if (typeof cents !== 'bigint') throw new TypeError('金额内部值必须是BigInt分');
  const negative = cents < 0n;
  const absolute = negative ? -cents : cents;
  return `${negative ? '-' : ''}${absolute / 100n}.${String(absolute % 100n).padStart(2, '0')}`;
}

export function multiplyMoney(cents, quantity) {
  if (typeof cents !== 'bigint' || !Number.isSafeInteger(quantity) || quantity < 0 || quantity > 1000000) throw new TypeError('数量需要0到1000000的整数');
  return cents * BigInt(quantity);
}

export function allocateMoney(cents, count) {
  if (typeof cents !== 'bigint' || cents < 0n || !Number.isSafeInteger(count) || count < 1 || count > 1000) throw new TypeError('分摊需要非负金额及1到1000份');
  const base = cents / BigInt(count);
  const remainder = cents % BigInt(count);
  return Array.from({ length: count }, (_, index) => base + (BigInt(index) < remainder ? 1n : 0n));
}
