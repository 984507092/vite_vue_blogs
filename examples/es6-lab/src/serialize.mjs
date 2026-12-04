import { Inventory, formatCents } from './inventory.mjs'

export function serialize(inventory) {
  return JSON.stringify(Array.from(inventory, item => ({ sku: item.sku, title: item.title, quantity: item.quantity, price: formatCents(item.priceCents) })), null, 2)
}

export function restore(text) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > 1024 * 1024) throw new RangeError('Snapshot is not bounded text')
  const data = JSON.parse(text)
  if (!Array.isArray(data) || data.length > 10000) throw new TypeError('Snapshot must be a bounded item array')
  return new Inventory(data)
}
