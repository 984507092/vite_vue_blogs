import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

test('six library builders preserve real ESM exports for the shared entry', async () => {
  for (const tool of ['webpack', 'rollup', 'rspack', 'esbuild', 'rolldown', 'farm']) {
    const filename = path.resolve('dist', tool, tool === 'farm' ? 'library.js' : 'library.mjs');
    const module = await import(pathToFileURL(filename).href);
    assert.equal(module.result, 6, tool);
    assert.equal(module.label, 'build-tool-lab', tool);
  }
});

test('Webpack and Rspack execute the loader and report plugin during real compilations', async () => {
  for (const tool of ['webpack', 'rspack']) {
    const module = await import(pathToFileURL(path.resolve('dist', tool, 'loader.mjs')).href);
    assert.equal(module.message, 'Hello, engineering!');
    const report = JSON.parse(await fs.readFile(path.join('dist', tool, 'build-report.json'), 'utf8'));
    assert.ok(report.assets.some(asset => asset.name === 'library.mjs' && asset.bytes > 0));
    assert.ok(report.assets.some(asset => asset.name === 'loader.mjs' && asset.bytes > 0));
  }
});

test('Vite emits HTML, stylesheet and a separate lazy module for the browser entry', async () => {
  const html = await fs.readFile('dist/vite/index.html', 'utf8');
  assert.match(html, /<script[^>]+type="module"/);
  assert.match(html, /<link[^>]+stylesheet/);
  const assets = await fs.readdir('dist/vite/assets');
  assert.ok(assets.some(filename => filename.endsWith('.css')));
  assert.ok(assets.some(filename => filename.startsWith('lazy-') && filename.endsWith('.js')));
});

test('the emitted source map retains real original modules and mapping data', async () => {
  const code = await fs.readFile('dist/esbuild/library.mjs', 'utf8');
  const map = JSON.parse(await fs.readFile('dist/esbuild/library.mjs.map', 'utf8'));
  assert.equal(map.version, 3);
  assert.ok(map.sources.some(filename => filename.endsWith('math.js')));
  assert.ok(map.sourcesContent.some(source => source.includes('Expected finite numbers')));
  assert.ok(map.mappings.length > 0);
  assert.match(code, /sourceMappingURL=/);
});
