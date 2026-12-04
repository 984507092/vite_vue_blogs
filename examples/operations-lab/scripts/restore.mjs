import { restore } from './snapshots.mjs'
const [snapshot, target] = process.argv.slice(2)
if (!snapshot || !target) throw new Error('Usage: node scripts/restore.mjs <snapshot-file> <empty-target-directory>')
console.log(await restore(snapshot, target))
