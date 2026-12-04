import { readFile, readdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import ts from 'typescript';

const project = fileURLToPath(new URL('../', import.meta.url));
const documents = path.resolve(process.argv[2] ?? path.join(project, '../../docs/view/learning/typescript'));
const temporary = await mkdtemp(path.join(project, 'lessons/.review-'));
const sources = [];
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) { await collect(filename); continue; }
    if (!filename.endsWith('.md')) continue;
    const content = await readFile(filename, 'utf8');
    let block = 0;
    for (const match of content.matchAll(/```ts\r?\n([\s\S]*?)\r?\n```/g)) {
      block += 1;
      const target = path.join(temporary, `lesson-${sources.length}.ts`);
      const code = match[1].replace(/from (['"])\.\/(domain|client|repository|events|store|form)\.js\1/g, 'from $1../../src/$2.js$1');
      await writeFile(target, code + '\nexport {};\n');
      sources.push({ filename, block, target });
    }
  }
}
try {
  await collect(documents);
  const configuration = ts.readConfigFile(path.join(project, 'tsconfig.json'), ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(configuration.config, ts.sys, project);
  const output = path.join(temporary, 'output');
  const program = ts.createProgram(sources.map(source => source.target), { ...parsed.options, types: [], rootDir: project, outDir: output, declaration: false, noEmitOnError: true });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, { getCanonicalFileName: value => value, getCurrentDirectory: () => project, getNewLine: () => '\n' }));
    process.exitCode = 1;
  } else {
    program.emit();
    const failures = [];
    for (const source of sources) {
      const emitted = path.join(output, path.relative(project, source.target).replace(/\.ts$/, '.js'));
      const result = spawnSync(process.execPath, [emitted], { cwd: project, encoding: 'utf8', timeout: 5000 });
      if (result.status !== 0) failures.push({ document: path.relative(documents, source.filename), block: source.block, output: result.stdout + result.stderr, error: result.error?.message });
    }
    console.log(JSON.stringify({ compiler: ts.version, compiled: sources.length, executed: sources.length, failures }, null, 2));
    if (failures.length) process.exitCode = 1;
  }
} finally { await rm(temporary, { recursive: true, force: true }); }
