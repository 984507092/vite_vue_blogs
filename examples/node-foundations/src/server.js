import { createFoundationServer } from './http.js';

const port = Number(process.env.PORT ?? 3500);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT需要1到65535整数');
const server = createFoundationServer();
server.listen(port, '127.0.0.1', () => console.log(`基础金额API http://127.0.0.1:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close());
