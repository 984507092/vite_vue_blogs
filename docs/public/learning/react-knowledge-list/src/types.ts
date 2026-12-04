export type KnowledgeItem = {
  id: string
  title: string
  topic: string
  done: boolean
  createdAt: number
}

export type StatusFilter = 'all' | 'todo' | 'done'
