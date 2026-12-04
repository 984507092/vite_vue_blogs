import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseMoney, formatMoney, multiplyMoney, allocateMoney } from './money.js';
import { saveJson, loadJson, copyFileStream } from './data.js';

const directory = await mkdtemp(join(tmpdir(), 'foundations-demo-'));
try {
  console.log('0.10+0.20=', formatMoney(parseMoney('0.10') + parseMoney('0.20')));
  console.log('19.90×3=', formatMoney(multiplyMoney(parseMoney('19.90'), 3)));
  console.log('1元分3份=', allocateMoney(100n, 3).map(formatMoney));
  const file = join(directory, 'data.json');
  const target = join(directory, 'copy.json');
  await saveJson(file, [{ title: 'I/O基础', amount: '0.30' }]);
  await copyFileStream(file, target);
  console.log(await loadJson(target));
} finally { await rm(directory, { recursive: true, force: true }); }
