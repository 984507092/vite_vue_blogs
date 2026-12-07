import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser, repository } from '../../src/lib/server';
import { parseSearch } from '../../src/core/validation';
export const metadata: Metadata = { title: '我的笔记' };
export default async function NotesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const query = parseSearch((await searchParams).q);
  const notes = await repository.list(user, query);
  return <section><div className="section-heading"><div><h1>我的知识笔记</h1><p className="muted">留下思考，也保留每次理解的变化。</p></div><Link className="button" href="/notes/new">＋ 新建笔记</Link></div>
    <form action="/notes" className="search"><label className="sr-only" htmlFor="q">搜索笔记</label><input id="q" name="q" defaultValue={query} maxLength={80} placeholder="搜索标题、正文或标签" /><button className="button secondary">搜索</button></form>
    <p className="result-count">{notes.length} 篇笔记{query ? ' · 搜索“' + query + '”' : ''}</p>
    {notes.length ? <div className="notes-grid">{notes.map(note => <article className="note-card" key={note.id}>
      <div className="tags">{note.tags.map(tag => <span key={tag}>{tag}</span>)}</div><h2><Link href={'/notes/' + note.id}>{note.title}</Link></h2>
      <p>{note.body.slice(0, 160)}</p><footer><time dateTime={note.updatedAt}>{note.updatedAt.slice(0, 10)}</time><span>v{note.revision}</span></footer>
    </article>)}</div> : <div className="empty"><h2>{query ? '没有匹配的笔记' : '从第一篇笔记开始'}</h2><p>{query ? '试试更短的关键词，或返回全部笔记。' : '把一个概念、一个疑问或一次实验写下来。'}</p><Link className="text-button" href={query ? '/notes' : '/notes/new'}>{query ? '显示全部' : '创建第一篇'}</Link></div>}
  </section>;
}
