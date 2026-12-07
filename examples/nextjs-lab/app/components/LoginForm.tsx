'use client';
import { useActionState, useState } from 'react';
import { loginAction } from '../actions';
export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, { error: '' });
  const [user, setUser] = useState('alice');
  return <form action={action} className="editor">
    <label>教学用户<select name="user" value={user} onChange={event => setUser(event.target.value)}><option value="alice">Alice</option><option value="bob">Bob</option></select></label>
    <label>教学登录码<input name="code" type="password" required maxLength={200} autoComplete="current-password" /></label>
    {state.error && <p className="alert" role="alert">{state.error}</p>}
    <button className="button" disabled={pending}>{pending ? '正在登录…' : '进入工作台'}</button>
  </form>;
}
