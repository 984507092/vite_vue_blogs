import type { Metadata } from 'next';
import { NoteForm } from '../../components/NoteForm';
import { createNoteAction } from '../../actions';
export const metadata: Metadata = { title: '新建笔记' };
export default function NewNotePage() { return <section className="narrow"><p className="eyebrow">WRITE TO UNDERSTAND</p><h1>新建知识笔记</h1><NoteForm action={createNoteAction} /></section>; }
