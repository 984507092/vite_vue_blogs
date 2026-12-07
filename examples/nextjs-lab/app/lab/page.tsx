import Link from 'next/link';
import { Suspense } from 'react';
import { setTimeout as delay } from 'node:timers/promises';
import { connection } from 'next/server';
import { Counter } from '../components/Counter';
async function SlowPanel() {
  await connection();
  await delay(500);
  return <p className="notice">服务端异步片段已完成。网络/运行方式影响到达时间，500ms 不是精确展示保证。</p>;
}
export default function LabPage() {
  return <section><p className="eyebrow">SEE THE BOUNDARIES</p><h1>服务端与客户端，各做一件事。</h1>
    <p className="lead">外层页面由服务器组件生成；下面按钮是客户端交互入口；慢片段有独立的 Suspense 边界。</p>
    <div className="lab-panel"><h2>客户端状态</h2><Counter /><p>初始HTML不等于没有客户端JavaScript，按钮水合后可交互。</p></div>
    <div className="lab-panel"><h2>服务端流式片段</h2><Suspense fallback={<p role="status">外壳已显示，正在等待慢片段…</p>}><SlowPanel /></Suspense></div>
    <p><Link className="text-button" href="/api/lab/clock">查看动态Route Handler</Link></p>
  </section>;
}
