import Link from 'next/link';
import { requireUser } from '../../src/lib/server';
import { logoutAction } from '../actions';
export default async function NotesLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <><div className="workspace-bar"><div><p className="eyebrow">PRIVATE WORKSPACE</p><strong>{user} 的笔记空间</strong></div>
    <div className="actions"><Link className="text-button" href="/notes">全部笔记</Link><form action={logoutAction}><button className="text-button">退出</button></form></div></div>{children}</>;
}
