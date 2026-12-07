import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hasRepositoryCode } from '../../../src/core/repository';
import { repository, requireUser } from '../../../src/lib/server';
import { DeleteForm } from '../../components/DeleteForm';
export const metadata: Metadata = { title: '笔记详情' };
export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  const owner = await requireUser();
  const { id } = await params;
  let note;
  try { note = await repository.get(owner, id); }
  catch (error) { if (hasRepositoryCode(error, 'NOTE_NOT_FOUND')) notFound(); throw error; }
  return <article className="narrow note-detail"><div className="tags">{note.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
    <h1>{note.title}</h1><p className="muted">更新于 <time dateTime={note.updatedAt}>{note.updatedAt}</time> · 版本 {note.revision}</p>
    <div className="note-body">{note.body}</div><div className="detail-actions"><Link className="button secondary" href={'/notes/' + note.id + '/edit'}>编辑笔记</Link><DeleteForm id={note.id} revision={note.revision} /></div></article>;
}
