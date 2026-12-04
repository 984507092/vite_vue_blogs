import { Inventory } from './inventory.mjs'
import { serialize, restore } from './serialize.mjs'

const inventory = new Inventory([
  { sku: 'BOOK', title: 'ES6 笔记', quantity: 2, price: '0.10' },
  { sku: 'PEN', title: '铅笔', quantity: 1, price: '0.20' }
])
inventory.adjust('BOOK', 1)
console.log(Array.from(inventory))
console.log(inventory.summary())
const snapshot = serialize(inventory)
console.log(snapshot)
console.log(restore(snapshot).summary())
