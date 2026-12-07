import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { transformSync, parseSync } from '@babel/core';
import { transformSync as swcTransform } from '@swc/wasm';
import { parseSync as oxcParse } from 'oxc-parser';
import { transformSync as oxcTransform } from 'oxc-transform';
import { transform as esbuildTransform } from 'esbuild';
import postcss from 'postcss';
import { transform as lightningTransform } from 'lightningcss';
import replaceLabel from '../plugins/replace-label.mjs';
import brandPlugin from '../plugins/postcss-brand.mjs';

let moduleId = 0;
const execute = code => import('data:text/javascript,' + encodeURIComponent(code) + '#case-' + moduleId++);

test('AST dependency collection ignores matching text inside strings', () => {
  const ast = parseSync('import value from "./real.js"; const text = "import fake from bad";', { configFile: false });
  const imports = ast.program.body.filter(node => node.type === 'ImportDeclaration').map(node => node.source.value);
  assert.deepEqual(imports, ['./real.js']);
});

test('Babel plugin changes only the exact sentinel and remains stable across files', async () => {
  const options = { configFile: false, plugins: [replaceLabel], sourceMaps: true, filename: 'label.js' };
  const first = transformSync('export const exact = "__COURSE__"; export const other = "prefix__COURSE__";', options);
  const module = await execute(first.code);
  assert.equal(module.exact, '工程化');
  assert.equal(module.other, 'prefix__COURSE__');
  assert.ok(first.map.sources.some(filename => filename.endsWith('label.js')));
  const repeated = transformSync(first.code, options);
  assert.equal((await execute(repeated.code)).exact, '工程化');
});

test('SWC and Oxc transform real TypeScript into executable modules with maps', async () => {
  const source = 'export const total: number = 3;';
  const swc = await swcTransform(source, { filename: 'input.ts', jsc: { parser: { syntax: 'typescript' }, target: 'es2022' }, module: { type: 'es6' }, sourceMaps: true });
  const parsed = oxcParse('input.ts', source);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.program.type, 'Program');
  assert.equal(parsed.module.hasModuleSyntax, true);
  const oxc = oxcTransform('input.ts', source, { lang: 'ts', target: 'es2022', sourcemap: true });
  assert.deepEqual(oxc.errors, []);
  for (const output of [swc, oxc]) {
    assert.equal((await execute(output.code)).total, 3);
    assert.doesNotMatch(output.code, /: number/);
  }
  assert.ok(JSON.parse(swc.map).sources.length > 0);
  assert.ok(oxc.map.sources.length > 0);
  assert.ok(oxcParse('broken.ts', 'const = ;').errors.length > 0);
});

test('PostCSS token processing and Lightning CSS produce a real bounded stylesheet', async () => {
  const result = await postcss([brandPlugin()]).process('.card { color: course-brand; padding: 0px; }', { from: 'input.css', to: 'output.css', map: { inline: false } });
  assert.match(result.css, /#206b45/);
  assert.deepEqual(result.warnings(), []);
  assert.ok(result.map.toJSON().sources.some(filename => filename.endsWith('input.css')));
  const output = lightningTransform({ filename: 'output.css', code: Buffer.from(result.css), minify: true, sourceMap: true });
  const css = output.code.toString();
  assert.match(css, /\.card/);
  assert.match(css, /#206b45/);
  assert.doesNotMatch(css, /course-brand/);
  assert.ok(JSON.parse(output.map.toString()).sources.length > 0);
});

test('a TypeScript type error can survive transpilation but the checker rejects it', async () => {
  const source = await fs.readFile('fixtures/invalid.ts', 'utf8');
  const output = await esbuildTransform(source, { loader: 'ts', format: 'esm' });
  assert.equal(typeof (await execute(output.code)).result, 'string');
  const result = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '--strict', '--skipLibCheck', '--target', 'ES2022', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', 'fixtures/invalid.ts'], { encoding: 'utf8', timeout: 10000 });
  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /2322|not assignable/);
});

test('JSX conversion invokes the configured runtime without claiming DOM rendering', async () => {
  const source = await fs.readFile('fixtures/component.tsx', 'utf8');
  const output = await esbuildTransform(source, { loader: 'tsx', format: 'esm', target: 'es2022', jsx: 'transform', jsxFactory: 'createElement' });
  const factory = 'function createElement(tag, props, ...children) { return { tag, props, children }; }\n';
  const module = await execute(factory + output.code);
  assert.deepEqual(module.Heading({ title: '构建原理' }), { tag: 'h1', props: { 'data-topic': 'build' }, children: ['构建原理'] });
});

test('build-time defines preserve string and boolean types in the emitted module', async () => {
  const output = await esbuildTransform('export const url = __URL__; export const enabled = __FLAG__;', { format: 'esm', define: { __URL__: JSON.stringify('https://example.invalid/api'), __FLAG__: 'false' } });
  const module = await execute(output.code);
  assert.equal(module.url, 'https://example.invalid/api');
  assert.equal(module.enabled, false);
});
