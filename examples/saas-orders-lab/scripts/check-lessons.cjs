const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const docs = path.resolve(root, '../../docs/view/learning/backend-business');
const stages = ['02-Node接口实战', '03-NestJS接口实战'];
if (!fs.existsSync(docs)) { console.log('SKIP: source ZIP contains no site Markdown; npm test validates the runnable project.'); process.exit(0); }
let runnable = 0, excerpts = 0;
for (const stage of stages) {
  for (const file of fs.readdirSync(path.join(docs, stage)).filter(value => value.endsWith('.md'))) {
    const source = fs.readFileSync(path.join(docs, stage, file), 'utf8');
    for (const match of source.matchAll(/```(js|javascript|ts)\r?\n([\s\S]*?)```/g)) {
      const code = match[2].trimEnd();
      const reference = code.match(/^\/\/ source: ([^\r\n]+)\r?\n/);
      if (reference) {
        const actual = fs.readFileSync(path.join(root, reference[1]), 'utf8').replaceAll('\r\n', '\n');
        const snippet = code.slice(reference[0].length).replaceAll('\r\n', '\n');
        if (!actual.includes(snippet)) throw new Error('Source excerpt drift: ' + stage + '/' + file + ' → ' + reference[1]);
        excerpts++;
      } else {
        if (match[1] === 'ts') throw new Error('Uncompiled standalone TS block: ' + file);
        const result = spawnSync(process.execPath, ['-e', code], { cwd: root, encoding: 'utf8', timeout: 15000, maxBuffer: 1024 * 1024 });
        if (result.error || result.status !== 0) throw new Error(stage + '/' + file + ': ' + (result.error?.message || result.stderr || result.stdout));
        console.log('RUN ' + stage + '/' + file + ': ' + result.stdout.trim().replaceAll('\n', ' | '));
        runnable++;
      }
    }
  }
}
console.log('Lesson checks passed: ' + runnable + ' executed JS blocks; ' + excerpts + ' exact source excerpts covered by npm test/build.');
