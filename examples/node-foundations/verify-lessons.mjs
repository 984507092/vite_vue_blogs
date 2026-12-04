import { readFile, readdir, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const project = fileURLToPath(new URL('./', import.meta.url));
const documents = path.resolve(process.argv[2] ?? path.join(project, '../../docs/view/learning/node/09-数据与IO基础'));
const directory = await mkdtemp(path.join(project, '.lesson-review-'));
const failures = [];
let checked = 0;
try {
  for (const name of (await readdir(documents)).sort()) {
    if (!name.endsWith('.md') || name === 'index.md') continue;
    const content = await readFile(path.join(documents, name), 'utf8');
    const grouped = [...content.matchAll(/```js file=([a-zA-Z0-9_-]+\.mjs)( entry)?\r?\n([\s\S]*?)\r?\n```/g)];
    if (grouped.length > 0) {
      const lessonDirectory = path.join(directory, 'group-' + checked);
      await mkdir(lessonDirectory);
      const entries = grouped.filter(match => match[2]);
      if (entries.length !== 1) throw new Error(name + ' requires exactly one multifile entry');
      for (const match of grouped) {
        await writeFile(path.join(lessonDirectory, match[1]), match[3]);
      }
      const result = spawnSync(process.execPath, [path.join(lessonDirectory, entries[0][1])], {
        cwd: lessonDirectory, encoding: 'utf8', timeout: 8000,
      });
      checked += grouped.length;
      if (result.status !== 0) failures.push({ lesson: name, kind: 'multifile', exit: result.status, output: result.stdout + result.stderr, error: result.error?.message });
    }
    let block = 0;
    for (const match of content.matchAll(/```js\r?\n([\s\S]*?)\r?\n```/g)) {
      block += 1;
      const code = match[1].replace(/from (['"])\.\/src\//g, 'from $1../src/');
      const target = path.join(directory, `lesson-${checked}.mjs`);
      await writeFile(target, code);
      const result = spawnSync(process.execPath, [target], { cwd: project, encoding: 'utf8', timeout: 8000 });
      checked += 1;
      if (result.status !== 0) failures.push({ lesson: name, block, exit: result.status, output: result.stdout + result.stderr, error: result.error?.message });
    }
  }
  console.log(JSON.stringify({ node: process.versions.node, checked, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} finally { await rm(directory, { recursive: true, force: true }); }
