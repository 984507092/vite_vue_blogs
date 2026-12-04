import type { KnowledgeItem, StatusFilter } from './types'

export function parseItems(serialized: string): KnowledgeItem[] {
  const value: unknown = JSON.parse(serialized)
  if (!Array.isArray(value) || value.length > 2000) {
    throw new Error('清单格式不正确，或超过 2000 条。')
  }
  const ids = new Set<string>()
  for (const item of value) {
    if (
      typeof item !== 'object' || item === null ||
      typeof item.id !== 'string' || item.id.length === 0 ||
      typeof item.title !== 'string' || item.title.trim().length === 0 || item.title.length > 80 ||
      typeof item.topic !== 'string' || item.topic.length > 30 ||
      typeof item.done !== 'boolean' ||
      typeof item.createdAt !== 'number' || !Number.isFinite(item.createdAt) ||
      ids.has(item.id)
    ) {
      throw new Error('清单中的条目不符合数据结构，或 ID 重复。')
    }
    ids.add(item.id)
  }
  return value as KnowledgeItem[]
}

export function addItem(items: KnowledgeItem[], item: KnowledgeItem): KnowledgeItem[] {
  if (items.length >= 2000 || items.some(current => current.id === item.id)) {
    throw new Error('清单已满，或条目 ID 重复。')
  }
  return [...items, item]
}

export function toggleItem(items: KnowledgeItem[], id: string): KnowledgeItem[] {
  return items.map(item => item.id === id ? { ...item, done: !item.done } : item)
}

export function deleteItem(items: KnowledgeItem[], id: string): KnowledgeItem[] {
  return items.filter(item => item.id !== id)
}

export function selectItems(items: KnowledgeItem[], query: string, status: StatusFilter): KnowledgeItem[] {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  return items.filter(item => {
    const matchesQuery = `${item.title} ${item.topic}`.toLocaleLowerCase().includes(normalizedQuery)
    const matchesStatus = status === 'all' || (status === 'done' ? item.done : !item.done)
    return matchesQuery && matchesStatus
  })
}
