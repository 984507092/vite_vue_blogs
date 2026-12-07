export function summarize(tasks) {
  return `总任务 ${tasks.length}，已完成 ${tasks.filter(task => task.done).length}`
}
