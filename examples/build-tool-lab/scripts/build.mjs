import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
process.chdir(root);
const entry = path.join(root, 'src/library.js');
const outputDirectory = tool => path.join(root, 'dist', tool);

export async function buildTool(tool) {
  await fs.mkdir(outputDirectory(tool), { recursive: true });
  if (tool === 'webpack' || tool === 'rspack') {
    const api = tool === 'webpack' ? (await import('webpack')).default : (await import('@rspack/core')).rspack;
    const ReportPlugin = require('../plugins/report-plugin.cjs');
    const compiler = api({
      context: root, mode: 'production', target: 'node',
      entry: { library: entry, loader: path.join(root, 'fixtures/loader-entry.js') },
      experiments: { outputModule: true },
      output: { path: outputDirectory(tool), filename: '[name].mjs', library: { type: 'module' } },
      devtool: 'source-map',
      module: { rules: [{ test: /\.txt$/, use: [{ loader: path.join(root, 'plugins/banner-loader.cjs'), options: { name: 'engineering' } }] }] },
      plugins: [new ReportPlugin()],
    });
    await new Promise((resolve, reject) => {
      compiler.run((error, stats) => {
        compiler.close(closeError => {
          if (error || closeError) reject(error || closeError);
          else if (stats.hasErrors()) reject(new Error(stats.toString({ all: false, errors: true })));
          else resolve();
        });
      });
    });
  } else if (tool === 'vite') {
    const { build } = await import('vite');
    await build({ root, logLevel: 'warn' });
  } else if (tool === 'rollup' || tool === 'rolldown') {
    const module = await import(tool);
    const bundle = await module[tool]({ input: entry });
    try { await bundle.write({ file: path.join(outputDirectory(tool), 'library.mjs'), format: 'es', sourcemap: true }); }
    finally { await bundle.close(); }
  } else if (tool === 'esbuild') {
    const { build } = await import('esbuild');
    await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: path.join(outputDirectory(tool), 'library.mjs'), sourcemap: true, target: 'es2022' });
  } else if (tool === 'farm') {
    const { build } = await import('@farmfe/core');
    await build({ compilation: { input: { library: entry }, output: { path: outputDirectory(tool), targetEnv: 'node', format: 'esm' }, mode: 'production' } });
  } else throw new Error('Unknown tool: ' + tool);
  console.log('built:', tool);
}

const requested = process.argv[2];
if (requested) {
  const tools = requested === 'all' ? ['webpack', 'vite', 'rollup', 'rspack', 'esbuild', 'rolldown', 'farm'] : [requested];
  for (const tool of tools) await buildTool(tool);
}
