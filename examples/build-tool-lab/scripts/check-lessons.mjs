import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const courseDirectory = fileURLToPath(new URL('../../../docs/view/learning/engineering/', import.meta.url));
const stages = ['01-模块与编译原理', '02-构建工具', '03-编译与样式'];
if (!fs.existsSync(courseDirectory)) throw new Error('Author check requires the documentation repository');
const failures = [];
let executed = 0;
let commonJs = 0;
function execute(source, isCommonJs) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, ['--input-type=' + (isCommonJs ? 'commonjs' : 'module')], { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
    let stderr = '';
    let error;
    const timeout = setTimeout(() => { error = 'Code block exceeded 15 seconds'; child.kill(); }, 15000);
    child.stdout.on('data', () => {});
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', failure => { error = failure.message; });
    child.on('close', status => { clearTimeout(timeout); resolve({ status, stderr, error }); });
    child.stdin.end(source);
  });
}
const server = await createServer({ root, logLevel: 'silent', server: { host: '127.0.0.1', port: 3510, strictPort: true }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  await server.listen();
  for (const stage of stages) {
    const directory = path.join(courseDirectory, stage);
    for (const filename of fs.readdirSync(directory).filter(name => name.endsWith('.md') && name !== 'index.md')) {
      const source = fs.readFileSync(path.join(directory, filename), 'utf8');
      for (const [index, match] of [...source.matchAll(/^```js\r?\n([\s\S]*?)^```/gm)].entries()) {
        const isCommonJs = /\bmodule\.exports\b|\brequire\(/.test(match[1]) && !/^import /m.test(match[1]);
        const result = await execute(match[1], isCommonJs);
        if (result.status !== 0) failures.push({ filename, index, error: result.stderr || result.error });
        executed += 1;
        if (isCommonJs) commonJs += 1;
      }
    }
  }
} finally { await server.close(); }
console.log(JSON.stringify({ executed, commonJs, failures }, null, 2));
if (failures.length) process.exitCode = 1;
