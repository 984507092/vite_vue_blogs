import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { createApp, initializeData } from '../src/app.mjs'
import { backup, restore } from '../scripts/snapshots.mjs'

test('HTTP probes distinguish liveness, readiness and running version without leaking errors', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'operations-test-'))
  const logs = []
  await initializeData(directory)
  const app = createApp({ dataDirectory: directory, version: 'test-version', logger: value => logs.push(JSON.parse(value)) })
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve))
  const address = 'http://127.0.0.1:' + app.server.address().port
  try {
    assert.deepEqual(await (await fetch(address + '/version')).json(), { version: 'test-version' })
    assert.equal((await fetch(address + '/health/ready')).status, 200)
    assert.equal((await (await fetch(address + '/notes')).json()).data.length, 1)
    app.markUnready()
    assert.equal((await fetch(address + '/health/ready')).status, 503)
    assert.equal((await fetch(address + '/health/live')).status, 200)
    assert.equal((await fetch(address + '/unknown')).status, 404)
    const malformed = await new Promise((resolve, reject) => {
      const socket = net.createConnection(app.server.address().port, '127.0.0.1')
      let output = ''
      socket.on('connect', () => socket.write('GET http://[ HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'))
      socket.on('data', data => { output += data.toString() })
      socket.on('end', () => resolve(output))
      socket.on('error', reject)
    })
    assert.match(malformed, /^HTTP\/1\.1 400/)
    assert.equal((await fetch(address + '/version')).status, 200)
    assert.ok(logs.every(log => typeof log.requestId === 'string' && typeof log.status === 'number'))
  } finally {
    await new Promise(resolve => app.server.close(resolve))
    await rm(directory, { recursive: true, force: true })
  }
})

test('backup restores to a new target, rejects tampering and preserves existing target', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'operations-snapshot-'))
  try {
    const source = path.join(directory, 'source')
    const target = path.join(directory, 'restored')
    await initializeData(source)
    const snapshot = await backup(source, path.join(directory, 'backups'))
    const output = await restore(snapshot, target)
    assert.equal(await readFile(output, 'utf8'), await readFile(path.join(source, 'notes.json'), 'utf8'))
    await assert.rejects(restore(snapshot, target), /Refusing/)
    const tampered = JSON.parse(await readFile(snapshot, 'utf8'))
    tampered.content = '[]'
    await writeFile(snapshot, JSON.stringify(tampered))
    await assert.rejects(restore(snapshot, path.join(directory, 'other')), /integrity/)
    await assert.rejects(backup(source, source), /differ/)
  } finally { await rm(directory, { recursive: true, force: true }) }
})
