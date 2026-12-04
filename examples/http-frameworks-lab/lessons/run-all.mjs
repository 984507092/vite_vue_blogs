import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
for (const number of [1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26]) {
  const filename = `lesson-${String(number).padStart(2, '0')}.mjs`
  execFileSync(process.execPath, [fileURLToPath(new URL(filename, import.meta.url))], { stdio: 'inherit', timeout: 20000 })
}
console.log('23 Node lesson scripts passed')
