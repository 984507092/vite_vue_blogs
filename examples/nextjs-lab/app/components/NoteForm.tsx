'use client';
import { useActionState, useId, useState } from 'react';
import type { FormState } from '../actions';
import type { Note } from '../../src/core/repository';
import { NOTE_BODY_MAX_BYTES, utf8Bytes } from '../../src/core/validation';
type Props = { action: (state: FormState, form: FormData) => Promise<FormState>; note?: Note };
export function NoteForm({ action, note }: Props) {
  const [state, formAction, pending] = useActionState(action, { error: '' });
  const [title, setTitle] = useState(note?.title ?? '');
  const [tags, setTags] = useState(note?.tags.join(', ') ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const bodyHelpId = useId();
  const bodyBytes = utf8Bytes(body.trim());
  return <form action={formAction} className="editor">
    {note && <input type="hidden" name="revision" value={note.revision} />}
    <label>标题<input name="title" required maxLength={100} value={title} onChange={event => setTitle(event.target.value)} placeholder="这次学到了什么？" /></label>
    <label>标签<span className="hint">英文逗号分隔，最多六个</span><input name="tags" value={tags} onChange={event => setTags(event.target.value)} maxLength={160} placeholder="react, next, rendering" /></label>
    <label>正文<span id={bodyHelpId} className="hint">最多 12000 UTF-8 字节，常见中文约 4000 字；当前 {bodyBytes} / {NOTE_BODY_MAX_BYTES} 字节</span>
      <textarea name="body" required maxLength={12000} rows={12} value={body} onChange={event => setBody(event.target.value)}
        aria-describedby={bodyHelpId} aria-invalid={bodyBytes > NOTE_BODY_MAX_BYTES} placeholder="写下机制、例子与自己的理解…" /></label>
    {state.error && <p role="alert" className="alert">{state.error}</p>}
    <button className="button" disabled={pending || bodyBytes > NOTE_BODY_MAX_BYTES}>{pending ? '正在保存…' : note ? '保存修改' : '创建笔记'}</button>
  </form>;
}
