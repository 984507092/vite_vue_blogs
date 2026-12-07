import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { repository, requireUser } from '../../../../src/lib/server';
import { hasRepositoryCode } from '../../../../src/core/repository';
import { NoteForm } from '../../../components/NoteForm';
import { updateNoteAction } from '../../../actions';
export const metadata: Metadata = { title: '编辑笔记' };
export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const owner = await requireUser();
  const { id } = await params;
  let note;
  try { note = await repository.get(owner, id); }
  catch (error) { if (hasRepositoryCode(error, 'NOTE_NOT_FOUND')) notFound(); throw error; }
  return <section className="narrow"><p className="eyebrow">REVISION {note.revision}</p><h1>更新你的理解</h1><NoteForm action={updateNoteAction.bind(null, id)} note={note} /></section>;
}
