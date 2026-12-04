import { mkdtemp, copyFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import ts from 'typescript';

const directory = fileURLToPath(new URL('./modules/', import.meta.url));
const temporary = await mkdtemp(fileURLToPath(new URL('./.review-multifile-', import.meta.url)));
try {
  const program = ts.createProgram([path.join(directory, 'consumer.ts')], {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    strict: true,
    exactOptionalPropertyTypes: true,
    noUncheckedIndexedAccess: true,
    verbatimModuleSyntax: true,
    types: [],
    skipLibCheck: true,
    rootDir: directory,
    outDir: temporary,
    noEmitOnError: true,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) throw new Error(diagnostics.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')).join('\n'));
  program.emit();
  await copyFile(path.join(directory, 'format.js'), path.join(temporary, 'format.js'));
  const result = spawnSync(process.execPath, [path.join(temporary, 'consumer.js')], { encoding: 'utf8', timeout: 5000 });
  if (result.status !== 0) throw new Error(result.stdout + result.stderr);
  console.log(result.stdout.trim());
  console.log('Declaration mapping, module augmentation and runtime implementation passed');
} finally { await rm(temporary, { recursive: true, force: true }); }
