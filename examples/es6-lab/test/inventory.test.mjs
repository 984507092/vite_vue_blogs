import test from 'node:test'
import assert from 'node:assert/strict'
import { Inventory, parseCents, formatCents } from '../src/inventory.mjs'
import { serialize, restore } from '../src/serialize.mjs'

test('decimal input uses integer cents and rejects ambiguity and unsafe values', () => {
  assert.equal(parseCents('0.10') + parseCents('0.20'), 30)
  assert.equal(formatCents(30), '0.30')
  for (const value of ['1.001', '-1', '1e2', ' 1', '01', 'Infinity', 0.1, '9007199254740991.00']) assert.throws(() => parseCents(value))
})

test('stock changes preserve identity, reject overselling and isolate returned values', () => {
  const inventory = new Inventory([{ sku: 'A', title: 'A', quantity: 2, price: '0.10' }])
  const first = inventory.get('A')
  first.quantity = 999
  assert.equal(inventory.get('A').quantity, 2)
  assert.throws(() => inventory.adjust('A', -3), /Insufficient/)
  assert.equal(inventory.get('A').quantity, 2)
  assert.equal(inventory.adjust('A', -1).quantity, 1)
  const snapshot = Array.from(inventory)
  snapshot[0].title = 'outside'
  assert.equal(inventory.get('A').title, 'A')
})

test('JSON roundtrip validates every item and rejects duplicate or malformed state', () => {
  const inventory = new Inventory([{ sku: 'A', title: 'book', quantity: 3, price: '0.10' }, { sku: 'B', title: 'book', quantity: 1, price: '0.20' }])
  assert.deepEqual(restore(serialize(inventory)).summary(), { kinds: 2, titles: ['book'], value: '0.50' })
  assert.throws(() => restore('{}'))
  assert.throws(() => restore('[{"sku":"A"}]'))
  assert.throws(() => new Inventory([{ sku: 'A', title: 'book', quantity: 1, price: '1' }, { sku: 'A', title: 'again', quantity: 2, price: '1' }]), /Duplicate/)
})

test('safe integer checks reject multiplication and accumulated total overflow', () => {
  const inventory = new Inventory([{ sku: 'A', title: 'book', quantity: Number.MAX_SAFE_INTEGER, price: '1' }])
  assert.throws(() => inventory.summary(), /Unsafe/)
})

test('the exact safe-cent boundary roundtrips and the next cent is rejected', () => {
  for (const text of ['90071992547409.00', '90071992547409.89', '90071992547409.90', '90071992547409.91']) {
    assert.equal(formatCents(parseCents(text)), text)
  }
  assert.equal(parseCents('90071992547409.91'), Number.MAX_SAFE_INTEGER)
  assert.throws(() => parseCents('90071992547409.92'), RangeError)
  assert.throws(() => parseCents('90071992547410'), RangeError)
})

test('a rejected quantity overflow preserves the last valid inventory state', () => {
  const inventory = new Inventory([{ sku: 'A', title: 'A', quantity: Number.MAX_SAFE_INTEGER, price: '0' }])
  const before = serialize(inventory)
  assert.throws(() => inventory.adjust('A', 1), /unsafe quantity/)
  assert.throws(() => inventory.adjust('missing', 1), /not found/)
  assert.equal(serialize(inventory), before)
  assert.equal(inventory.summary().value, '0.00')
})

test('individually safe subtotals can overflow only when accumulated', () => {
  const inventory = new Inventory([
    { sku: 'A', title: 'A', quantity: 1, price: '90071992547409.91' },
    { sku: 'B', title: 'B', quantity: 1, price: '0.01' }
  ])
  assert.throws(() => inventory.summary(), /Unsafe inventory total/)
  assert.equal(inventory.get('A').priceCents, Number.MAX_SAFE_INTEGER)
  assert.equal(inventory.get('B').priceCents, 1)
})

test('restore distinguishes syntax, structural and byte-budget failures', () => {
  assert.throws(() => restore('{'), SyntaxError)
  assert.throws(() => restore('{}'), TypeError)
  assert.throws(() => restore(JSON.stringify(new Array(10001).fill(null))), /bounded item array/)
  const oversized = '中'.repeat(Math.floor(1024 * 1024 / 3) + 1)
  assert.ok(oversized.length < 1024 * 1024)
  assert.throws(() => restore(oversized), /bounded text/)
})
