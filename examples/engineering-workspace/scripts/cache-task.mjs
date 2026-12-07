import fs from 'node:fs'
import crypto from 'node:crypto'
const inputs = ['packages/domain/src/index.js', 'packages/contracts/src/index.js', 'pnpm-lock.yaml']
const digest = crypto.createHash('sha256')
for (const file of inputs) { digest.update(file); digest.update(fs.readFileSync(file)) }
digest.update(JSON.stringify({ node: process.versions.node, mode: process.env.TEACHING_MODE ?? 'default' }))
const key = digest.digest('hex')
const output = '.cache/teaching/' + key + '.json'
fs.mkdirSync('.cache/teaching', { recursive: true })
if (fs.existsSync(output)) console.log(JSON.stringify({ key, cache: 'hit', value: JSON.parse(fs.readFileSync(output, 'utf8')) }))
else { const value = { inputBytes: inputs.reduce((sum, file) => sum + fs.statSync(file).size, 0) }; fs.writeFileSync(output, JSON.stringify(value)); console.log(JSON.stringify({ key, cache: 'miss', value })) }
