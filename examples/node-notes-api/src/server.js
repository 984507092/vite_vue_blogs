import { resolve } from 'node:path';
import { createNotesServer } from './app.js';
import { NoteStore } from './store.js';

const port = Number(process.env.PORT ?? 3100);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT 必须是 1 到 65535 的整数');
const store = await NoteStore.open(resolve(process.env.NOTES_FILE ?? './data/notes.json'));
const server = createNotesServer({ store });
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(JSON.stringify({ event: 'listening', address: server.address() })));
let stopping = false;
async function stop(signal) {
  if (stopping) return;
  stopping = true;
  console.log(JSON.stringify({ event: 'shutdown', signal }));
  const deadline = setTimeout(() => { server.closeAllConnections(); process.exitCode = 1; }, 10000);
  deadline.unref();
  await new Promise((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose()));
  await store.flush();
  clearTimeout(deadline);
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop(signal).catch(error => { console.error(error); process.exitCode = 1; }));
