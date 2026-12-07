import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
export const metadata: Metadata = {
  metadataBase: new URL('http://localhost:3600'),
  title: { default: 'Knowledge Notes · Next.js Lab', template: '%s · Knowledge Notes' },
  description: '用真实 Next.js App Router 学习服务端渲染、交互、权限与持久化的独立项目。',
  robots: { index: false, follow: false },
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>
    <a className="skip" href="#main">跳到内容</a>
    <header className="topbar"><Link className="brand" href="/">Knowledge Notes <span>Next.js Lab</span></Link>
      <nav aria-label="主导航"><Link href="/notes">我的笔记</Link><Link href="/lab">原理实验</Link></nav></header>
    <main id="main" className="shell">{children}</main>
    <footer className="footer">本机教学项目 · 文件仅单进程持久化 · 演示用户互相隔离</footer>
  </body></html>;
}
