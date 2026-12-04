import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const projectDirectory = fileURLToPath(new URL('../', import.meta.url));
const courseDirectory = fileURLToPath(new URL('../../../docs/view/learning/promise/', import.meta.url));
if (!fs.existsSync(courseDirectory)) throw new Error('Author check requires the documentation repository');
const failures = [];
let executed = 0;
let commonJsBlocks = 0;
for (const stage of fs.readdirSync(courseDirectory, { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  const directory = path.join(courseDirectory, stage.name);
  for (const filename of fs.readdirSync(directory).filter(name => name.endsWith('.md') && name !== 'index.md')) {
    const source = fs.readFileSync(path.join(directory, filename), 'utf8');
    for (const [index, match] of [...source.matchAll(/^```js\r?\n([\s\S]*?)^```/gm)].entries()) {
      const commonJs = /\bmodule\.exports\b/.test(match[1]);
      const result = spawnSync(process.execPath, ['--input-type=' + (commonJs ? 'commonjs' : 'module')], {
        input: match[1], cwd: projectDirectory, encoding: 'utf8', timeout: 5000,
      });
      if (result.status !== 0) failures.push({ filename, index, error: result.stderr || result.error?.message });
      if (commonJs) commonJsBlocks += 1;
      executed += 1;
    }
  }
}
console.log(JSON.stringify({ executed, commonJsBlocks, failures }, null, 2));
if (failures.length) process.exitCode = 1;
