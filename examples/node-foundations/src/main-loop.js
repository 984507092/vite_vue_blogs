import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { isMainThread, threadId } from 'node:worker_threads';

export async function inspectMainLoop() {
  const events = [];
  const record = name => events.push({ name, isMainThread, threadId });
  const file = readFile(new URL('./main-loop.js', import.meta.url), 'utf8').then(content => {
    record('file');
    return content.length > 0;
  });
  const microtask = Promise.resolve().then(() => record('microtask'));
  let sum = 0;
  for (let value = 1; value <= 10000; value += 1) sum += value;
  record('sync');
  await microtask;
  const fileRead = await file;
  return { events, sum, fileRead, pid: process.pid };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await inspectMainLoop(), null, 2));
}
