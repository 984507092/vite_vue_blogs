export function parseCents(value) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d*)(\.\d{1,2})?$/.test(value)) throw new TypeError('Price must be a non-negative decimal with at most two fraction digits')
  const parts = value.split('.')
  const fraction = ((parts[1] || '') + '00').slice(0, 2)
  const cents = Number(parts[0]) * 100 + Number(fraction)
  if (!Number.isSafeInteger(cents)) throw new RangeError('Price exceeds safe integer range')
  return cents
}

export function formatCents(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('Invalid cents')
  const whole = Math.floor(value / 100)
  const fraction = value % 100
  return String(whole) + '.' + (fraction < 10 ? '0' : '') + String(fraction)
}

export function parseItem(input) {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) throw new TypeError('Item must be an object')
  if (typeof input.sku !== 'string' || !/^[A-Z0-9_-]{1,32}$/.test(input.sku)) throw new TypeError('Invalid SKU')
  if (typeof input.title !== 'string' || !input.title.trim() || input.title.length > 100) throw new TypeError('Invalid title')
  if (!Number.isSafeInteger(input.quantity) || input.quantity < 0) throw new RangeError('Invalid quantity')
  return { sku: input.sku, title: input.title.trim(), quantity: input.quantity, priceCents: parseCents(input.price) }
}

export class Inventory {
  constructor(items) {
    this.items = new Map()
    for (const input of items || []) {
      const item = parseItem(input)
      if (this.items.has(item.sku)) throw new Error('Duplicate SKU')
      this.items.set(item.sku, item)
    }
  }

  get(sku) {
    const item = this.items.get(sku)
    return item ? Object.assign({}, item) : undefined
  }

  adjust(sku, change) {
    const item = this.items.get(sku)
    if (!item) throw new Error('SKU not found')
    if (!Number.isSafeInteger(change)) throw new RangeError('Invalid change')
    const quantity = item.quantity + change
    if (!Number.isSafeInteger(quantity) || quantity < 0) throw new RangeError('Insufficient stock or unsafe quantity')
    const next = Object.assign({}, item, { quantity })
    this.items.set(sku, next)
    return Object.assign({}, next)
  }

  *[Symbol.iterator]() {
    for (const item of this.items.values()) yield Object.assign({}, item)
  }

  summary() {
    let valueCents = 0
    const labels = new Set()
    for (const item of this) {
      const subtotal = item.quantity * item.priceCents
      if (!Number.isSafeInteger(subtotal) || !Number.isSafeInteger(valueCents + subtotal)) throw new RangeError('Unsafe inventory total')
      valueCents += subtotal
      labels.add(item.title)
    }
    return { kinds: this.items.size, titles: Array.from(labels), value: formatCents(valueCents) }
  }
}
