import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const extensions = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'web/index.html' : pathname.slice(1);
    if (!(relative.startsWith('web/') || relative.startsWith('src/'))) {
      response.writeHead(404).end(); return;
    }
    const filename = path.resolve(root, relative);
    if (!filename.startsWith(root + path.sep) || !extensions[path.extname(filename)]) {
      response.writeHead(404).end(); return;
    }
    const content = await fs.readFile(filename);
    response.writeHead(200, { 'Content-Type': extensions[path.extname(filename)], 'Content-Length': content.length, 'X-Content-Type-Options': 'nosniff' });
    response.end(content);
  } catch { response.writeHead(404).end(); }
});
server.listen(8787, '127.0.0.1', () => console.log('JavaScript lab: http://127.0.0.1:8787'));
process.on('SIGINT', () => server.close());
