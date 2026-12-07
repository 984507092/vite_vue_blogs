// Run with Node 24 from the python directory, against the full API on 3522.
const username = process.env.LEARNING_LOGIN_USERNAME;
const password = process.env.LEARNING_LOGIN_PASSWORD;
const origin = process.env.SAAS_DEMO_URL ?? 'http://127.0.0.1:3522';
if (!username || !password) {
  throw new Error('Set LEARNING_LOGIN_USERNAME and LEARNING_LOGIN_PASSWORD locally first');
}
const response = await fetch(new URL('/api/v1/auth/login', origin), {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password }),
  signal: AbortSignal.timeout(8000),
});
const body = await response.json();
if (!response.ok) {
  throw new Error(`Login HTTP ${response.status}: ${body.error?.code ?? 'UNKNOWN'}`);
}
const orders = await fetch(new URL('/api/v1/orders', origin), {
  headers: { Authorization: `Bearer ${body.data.accessToken}`, 'X-Tenant-Id': 'tenant-a' },
  signal: AbortSignal.timeout(8000),
});
const result = await orders.json();
if (!orders.ok) {
  throw new Error(`Orders HTTP ${orders.status}: ${result.error?.code ?? 'UNKNOWN'}`);
}
console.log({ loginStatus: response.status, expiresIn: body.data.expiresIn,
  user: body.data.user, ordersStatus: orders.status, orderCount: result.data.length });
// Do not log the password or access token, and do not persist them in this demo.
