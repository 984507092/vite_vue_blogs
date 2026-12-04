import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import ts from 'typescript';

const root = fileURLToPath(new URL('./workspace/', import.meta.url));
const output = path.join(root, 'dist');
try {
  const program = ts.createProgram(['web', 'api'].map(name => path.join(root, 'apps', name, 'main.ts')), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    types: [],
    rootDir: path.join(root, 'apps'),
    outDir: output,
    noEmitOnError: true,
    skipLibCheck: true,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) throw new Error(diagnostics.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')).join('\n'));
  program.emit();
  for (const name of ['web', 'api']) {
    const result = spawnSync(process.execPath, [path.join(output, name, 'main.js')], { cwd: root, encoding: 'utf8', timeout: 5000 });
    if (result.status !== 0) throw new Error(result.stdout + result.stderr);
    console.log(result.stdout.trim());
  }
  console.log('Both workspace consumers resolved the public package exports at compile and runtime');
} finally { await rm(output, { recursive: true, force: true }); }
