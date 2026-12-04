import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createReadStream, createWriteStream } from 'node:fs';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';

export async function saveJson(file, value) {
  const serialized = JSON.stringify(value, null, 2);
  if (serialized === undefined) throw new TypeError('根值不能序列化为JSON');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, serialized, 'utf8');
}

export async function loadJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

export function copyFileStream(source, target, signal) {
  return pipeline(createReadStream(source), createWriteStream(target, { flags: 'wx' }), ...(signal ? [{ signal }] : []));
}
