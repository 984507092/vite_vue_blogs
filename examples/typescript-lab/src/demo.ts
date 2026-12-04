import { ArticleRepository } from './repository.js'
import { EventBus } from './events.js'
import { createStore } from './store.js'
import { formatResult } from './domain.js'
import { validateForm } from './form.js'
import type { Article } from './domain.js'

const repository = new ArticleRepository()
const events = new EventBus<{ created: Article; published: { id: string } }>()
const store = createStore({ count: 0 })
events.on('created', article => { store.update(previous => ({ count: previous.count + 1 })); console.log('created', article.title) })
const article = repository.create({ title: 'TypeScript 从零到项目' })
events.emit('created', article)
console.log(formatResult(repository.update(article.id, article.revision, { status: 'published' })))
console.log(repository.list(), store.getState())
console.log(validateForm([{ key: 'title', label: '标题', kind: 'text', required: true }], { title: '我的学习笔记' }))
