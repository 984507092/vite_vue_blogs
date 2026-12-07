'use client';
import { useActionState } from 'react';
import { deleteNoteAction } from '../actions';
export function DeleteForm({ id, revision }: { id: string; revision: number }) {
  const [state, action, pending] = useActionState(deleteNoteAction, { error: '' });
  return <form action={action} onSubmit={event => { if (!window.confirm('确定删除这篇笔记？')) event.preventDefault(); }}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="revision" value={revision} />
    <button className="text-button danger" disabled={pending}>{pending ? '正在删除…' : '删除笔记'}</button>
    {state.error && <p className="alert" role="alert">{state.error}</p>}
  </form>;
}
