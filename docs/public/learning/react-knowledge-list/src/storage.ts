import { parseItems } from './model'
import type { KnowledgeItem } from './types'

export const storageKey = 'learning.knowledge-list.v1'

export type LoadResult = { items: KnowledgeItem[]; error: string | null }

export function loadItems(): LoadResult {
  try {
    const serialized = window.localStorage.getItem(storageKey)
    return { items: serialized === null ? [] : parseItems(serialized), error: null }
  } catch {
    return { items: [], error: '无法读取本机保存的数据。请检查浏览器存储，确认备份后再重置。' }
  }
}

export function saveItems(items: KnowledgeItem[]): string | null {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(items))
    return null
  } catch {
    return '本机保存失败。当前修改仍在本页，刷新前请复制需要保留的内容。'
  }
}

export function clearSavedItems(): string | null {
  try {
    window.localStorage.removeItem(storageKey)
    return null
  } catch {
    return '无法清理浏览器存储，请检查浏览器设置后重试。'
  }
}
