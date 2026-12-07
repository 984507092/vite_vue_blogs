const { createDomain } = require('../shared/domain.cjs');
// Local administrator fixture: possession of filesystem/database access is the trust boundary.
const [tenantId, orderId, paymentId, eventId, amountText] = process.argv.slice(2);
let domain;
try {
  if (!/^\d+$/.test(amountText || '')) throw new Error('Usage: npm run pay:fixture -- tenant-a ORDER_ID PAYMENT_ID EVENT_ID 1990');
  domain = createDomain(process.env.ORDERS_DB || '.data/orders.sqlite');
  console.log(JSON.stringify({ data: domain.applyPayment({ tenantId, orderId, paymentId, eventId, amount: Number(amountText) }) }, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }
finally { domain?.close(); }
