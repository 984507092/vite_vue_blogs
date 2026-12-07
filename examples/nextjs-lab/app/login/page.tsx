import type { Metadata } from 'next';
import { LoginForm } from '../components/LoginForm';
export const metadata: Metadata = { title: '登录' };
export default function LoginPage() {
  return <section className="narrow"><p className="eyebrow">LOCAL LEARNING</p><h1>进入你的笔记</h1>
    <p className="muted">选择演示身份，输入本机环境配置的教学登录码。Alice 与 Bob 的笔记互不可见。</p><LoginForm /></section>;
}
