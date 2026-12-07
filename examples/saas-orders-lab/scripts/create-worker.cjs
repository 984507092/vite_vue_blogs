const { parentPort, workerData } = require('node:worker_threads');
const { createDomain } = require('../shared/domain.cjs');
const { principalFor } = require('../shared/auth.cjs');
let domain;
try {
  domain = createDomain(workerData.file);
  domain.create(principalFor('buyer-a', 'tenant-a'), { items: [{ skuId: 'sku-1', quantity: 1 }] }, workerData.key);
  parentPort.postMessage({ ok: true });
} catch (error) { parentPort.postMessage({ status: error.status, message: error.message }); }
finally { domain?.close(); }
