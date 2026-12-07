export class Problem extends Error {
  constructor(status, message) { super(message); this.status = status }
}

export function parseTask(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Problem(400, 'object required')
  const title = typeof input.title === 'string' ? input.title.trim() : ''
  if (!title || title.length > 120) throw new Problem(400, 'title must contain 1–120 characters')
  const body = input.body ?? ''
  if (typeof body !== 'string' || body.length > 10000) throw new Problem(400, 'body must be a string of at most 10000 characters')
  const status = input.status ?? 'todo'
  if (!['todo', 'done'].includes(status)) throw new Problem(400, 'status must be todo or done')
  return { title, body, status }
}

export function searchTasks(tasks, query) {
  const terms = [...new Set(query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean))]
  if (!terms.length) return []
  return tasks.map(task => ({ ...task, score: terms.reduce((score, term) => score + (`${task.title}\n${task.body}`.toLocaleLowerCase().includes(term) ? 1 : 0), 0) }))
    .filter(task => task.score > 0).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, 10)
}

export function renderExport(task) {
  return `# ${task.title}\n\n${task.body}\n\n状态：${task.status}\n版本：${task.version}\n`
}
