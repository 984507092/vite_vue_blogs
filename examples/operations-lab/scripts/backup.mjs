import { backup } from './snapshots.mjs'
const [source, target] = process.argv.slice(2)
if (!source || !target) throw new Error('Usage: node scripts/backup.mjs <source-directory> <backup-directory>')
console.log(await backup(source, target))
