import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

function runLesson(folder, entry) {
  const cwd = fileURLToPath(new URL('../lessons/' + folder + '/', import.meta.url));
  const result = spawnSync(process.execPath, [entry], { cwd, encoding: 'utf8', timeout: 5000 });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim().replaceAll('\r\n', '\n');
}

test('ESM多文件实验观察实时绑定', () => {
  assert.equal(runLesson('esm', 'esm-demo.mjs'), '0\n1\ntrue');
});

test('CommonJS多文件实验观察缓存与局部exports重绑', () => {
  assert.equal(runLesson('commonjs', 'cjs-demo.cjs'), 'true 1 1\nundefined');
});

test('CommonJS循环读取尚未完成的导出', () => {
  const cwd = fileURLToPath(new URL('../lessons/cycles/', import.meta.url));
  const result = spawnSync(process.execPath, ['-e', 'console.log(JSON.stringify(require("./a.cjs")))'],
    { cwd, encoding: 'utf8', timeout: 5000 });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { name: 'A-done', observed: 'A-start' });
});

test('动态import复用模块实例并报告加载失败', () => {
  assert.equal(runLesson('lazy', 'lazy.mjs'), 'before import\nfeature evaluated\n按需模块 true\nload failed');
});
