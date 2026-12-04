import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { addItem, deleteItem, selectItems, toggleItem } from './model'
import { clearSavedItems, loadItems, saveItems } from './storage'
import type { KnowledgeItem, StatusFilter } from './types'

type KnowledgeRowProps = {
  item: KnowledgeItem
  onToggle: (id: string) => void
  onDelete: (id: string) => void
}

function KnowledgeRow({ item, onToggle, onDelete }: KnowledgeRowProps) {
  return (
    <li className="knowledge-row">
      <label className="knowledge-label">
        <input type="checkbox" checked={item.done} onChange={() => onToggle(item.id)} />
        <span>
          <strong className={item.done ? 'completed' : undefined}>{item.title}</strong>
          <small>{item.topic || '未分类'}</small>
        </span>
      </label>
      <button type="button" className="secondary" onClick={() => onDelete(item.id)}>
        删除<span className="sr-only"> {item.title}</span>
      </button>
    </li>
  )
}

export default function App() {
  const [initial] = useState(loadItems)
  const [items, setItems] = useState<KnowledgeItem[]>(initial.items)
  const [loadError, setLoadError] = useState(initial.error)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [topic, setTopic] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [formError, setFormError] = useState<string | null>(null)
  const visibleItems = selectItems(items, query, status)
  const completedCount = items.filter(item => item.done).length

  useEffect(() => {
    if (loadError) return
    setSaveError(saveItems(items))
  }, [items, loadError])

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setFormError('请填写知识点标题。')
      return
    }
    if (items.length >= 2000) {
      setFormError('最多保留 2000 条，请先整理现有知识点。')
      return
    }
    const item: KnowledgeItem = {
      id: crypto.randomUUID(),
      title: cleanTitle,
      topic: topic.trim(),
      done: false,
      createdAt: Date.now(),
    }
    setItems(previous => addItem(previous, item))
    setTitle('')
    setFormError(null)
  }

  function handleResetStorage() {
    if (!window.confirm('确认已经备份需要的数据，并清空此清单的本机保存内容吗？')) return
    const error = clearSavedItems()
    if (error) {
      setSaveError(error)
      return
    }
    setItems([])
    setLoadError(null)
    setSaveError(null)
  }

  return (
    <main className="page">
      <header>
        <p className="eyebrow">一步一课，留下自己的理解</p>
        <h1>个人知识清单</h1>
        <p>记录要学的知识，按主题查找，完成后勾选。</p>
      </header>

      {(loadError || saveError) && (
        <aside className="notice" role="alert">
          <p>{loadError || saveError}</p>
          <button type="button" className="secondary" onClick={handleResetStorage}>重置本机保存</button>
        </aside>
      )}

      <section className="panel" aria-labelledby="add-heading">
        <h2 id="add-heading">添加知识点</h2>
        <form className="add-form" onSubmit={handleAdd}>
          <label>
            标题
            <input
              value={title}
              onChange={event => setTitle(event.target.value)}
              maxLength={80}
              required
              placeholder="例如：理解 React 状态快照"
              aria-describedby={formError ? 'form-error' : undefined}
            />
          </label>
          <label>
            主题
            <input value={topic} onChange={event => setTopic(event.target.value)} maxLength={30} placeholder="例如：React" />
          </label>
          <button type="submit" disabled={Boolean(loadError) || !title.trim()}>添加</button>
        </form>
        {formError && <p id="form-error" role="alert">{formError}</p>}
      </section>

      <section className="panel" aria-labelledby="list-heading">
        <div className="list-heading">
          <h2 id="list-heading">我的清单</h2>
          <p aria-live="polite">{completedCount} / {items.length} 已完成</p>
        </div>
        <div className="filters">
          <label>
            搜索标题或主题
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <label>
            学习状态
            <select value={status} onChange={event => setStatus(event.target.value as StatusFilter)}>
              <option value="all">全部</option>
              <option value="todo">待学习</option>
              <option value="done">已完成</option>
            </select>
          </label>
        </div>
        {visibleItems.length === 0 ? (
          <p className="empty">{items.length === 0 ? '添加第一个知识点，开始学习。' : '没有匹配的知识点，试试其他关键词或状态。'}</p>
        ) : (
          <ul className="knowledge-list">
            {visibleItems.map(item => (
              <KnowledgeRow
                key={item.id}
                item={item}
                onToggle={id => setItems(previous => toggleItem(previous, id))}
                onDelete={id => setItems(previous => deleteItem(previous, id))}
              />
            ))}
          </ul>
        )}
        <p className="storage-note">数据保存在当前浏览器中。清理站点数据或切换设备后不会自动恢复。</p>
      </section>
    </main>
  )
}
