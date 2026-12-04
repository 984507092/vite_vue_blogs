import path from 'node:path'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { atomicWrite } from '../src/app.mjs'

const digest = value => createHash('sha256').update(value).digest('hex')

export async function backup(sourceDirectory, backupDirectory) {
  if (path.resolve(sourceDirectory) === path.resolve(backupDirectory)) throw new Error('Backup directory must differ from source')
  const content = await readFile(path.join(sourceDirectory, 'notes.json'), 'utf8')
  const data = JSON.parse(content)
  if (!Array.isArray(data)) throw new Error('Notes must be an array')
  const snapshot = { format: 1, createdAt: new Date().toISOString(), sha256: digest(content), content }
  await mkdir(backupDirectory, { recursive: true })
  const filename = path.join(backupDirectory, 'snapshot-' + Date.now() + '.json')
  await writeFile(filename, JSON.stringify(snapshot, null, 2), { flag: 'wx' })
  return filename
}

export async function restore(snapshotFile, targetDirectory) {
  const snapshot = JSON.parse(await readFile(snapshotFile, 'utf8'))
  if (snapshot.format !== 1 || typeof snapshot.content !== 'string' || snapshot.sha256 !== digest(snapshot.content)) throw new Error('Snapshot integrity check failed')
  const data = JSON.parse(snapshot.content)
  if (!Array.isArray(data) || data.some(note => typeof note?.id !== 'string' || typeof note?.title !== 'string')) throw new Error('Snapshot schema invalid')
  await mkdir(targetDirectory, { recursive: true })
  const filename = path.join(targetDirectory, 'notes.json')
  try { await readFile(filename); throw new Error('Refusing to overwrite an existing target') }
  catch (error) { if (error.code !== 'ENOENT') throw error }
  await atomicWrite(filename, snapshot.content)
  return filename
}
