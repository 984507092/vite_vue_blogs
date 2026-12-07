// Run with Node 24 from the project root; never paste into a documentation page console.
process.loadEnvFile('.env');
const base = process.env.DEMO_URL || 'http://127.0.0.1:3520';
const response = await fetch(base + '/api/v1/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'buyer-a', password: process.env.LEARNING_LOGIN_PASSWORD })
});
const result = await response.json();
if (!response.ok) throw new Error('Login HTTP ' + response.status + ': ' + result.error?.code);
console.log('Login:', response.status, result.data.tokenType, result.data.expiresIn, result.data.user.username);
const orders = await fetch(base + '/api/v1/orders', {
  headers: { authorization: result.data.tokenType + ' ' + result.data.accessToken, 'x-tenant-id': 'tenant-a' }
});
const list = await orders.json();
if (!orders.ok) throw new Error('Orders HTTP ' + orders.status + ': ' + list.error?.code);
console.log('Orders:', orders.status, 'total', list.data.total);
