'use client';
import { useEffect } from 'react';
export default function NotesError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error('notes_boundary', error.digest ?? error.name); }, [error]);
  return <section className="empty"><h1>笔记暂时没有读出来</h1><p>当前操作未被当作成功，请检查本机服务后再试。</p>
    <button className="button" onClick={reset}>重新读取</button></section>;
}
