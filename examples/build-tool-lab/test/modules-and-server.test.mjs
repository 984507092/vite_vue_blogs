import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'vite';

test('real module files show ESM live binding and CommonJS shared export identity', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'build-module-test-'));
  try {
    await fs.writeFile(path.join(directory, 'counter.mjs'), 'export let count = 0; export function increment() { count += 1; }');
    await fs.writeFile(path.join(directory, 'consumer.mjs'), 'import { count, increment } from "./counter.mjs"; console.log(count); increment(); console.log(count);');
    const result = spawnSync(process.execPath, [path.join(directory, 'consumer.mjs')], { encoding: 'utf8', timeout: 5000 });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim().replaceAll('\r', ''), '0\n1');
    await fs.writeFile(path.join(directory, 'counter.cjs'), 'let count = 0; exports.next = () => ++count; exports.read = () => count; exports = { wrong: true };');
    await fs.writeFile(path.join(directory, 'consumer.cjs'), 'const first = require("./counter.cjs"); const second = require("./counter.cjs"); console.log(first === second, first.next(), second.read(), first.wrong);');
    const commonJs = spawnSync(process.execPath, [path.join(directory, 'consumer.cjs')], { encoding: 'utf8', timeout: 5000 });
    assert.equal(commonJs.status, 0, commonJs.stderr);
    assert.equal(commonJs.stdout.trim(), 'true 1 1 undefined');
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

test('the actual Vite plugin serves health, transforms modules and resolves its virtual module', async () => {
  const server = await createServer({ root: process.cwd(), logLevel: 'silent', server: { host: '127.0.0.1', port: 0, strictPort: true }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    await server.listen();
    const address = server.httpServer.address();
    const base = 'http://127.0.0.1:' + address.port;
    const response = await fetch(base + '/__lab/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok', mode: 'development' });
    const module = await fetch(base + '/src/main.js');
    assert.equal(module.status, 200);
    assert.match(await module.text(), /import/);
    const virtual = await server.ssrLoadModule('virtual:course');
    assert.equal(virtual.name, '工程化课程');
    const css = await fetch(base + '/src/style.css');
    assert.equal(css.status, 200);
    assert.match(await css.text(), /203c32/);
  } finally { await server.close(); }
});
