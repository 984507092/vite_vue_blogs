import Link from 'next/link';
export default function HomePage() {
  return <section className="hero">
    <p className="eyebrow">APP ROUTER / SERVER & CLIENT</p><h1>把零散知识，<br />写成自己的笔记。</h1>
    <p className="lead">从服务端读取到安全写入，用一个小而完整的项目观察 Next.js 的运行过程。</p>
    <div className="actions"><Link className="button" href="/notes">进入笔记工作台</Link><Link className="button secondary" href="/lab">查看原理实验</Link></div>
    <div className="feature-grid"><article><strong>服务端读取</strong><p>会话与仓库留在服务器，客户端只接收需要显示的数据。</p></article>
      <article><strong>完整 CRUD</strong><p>新增、编辑、搜索、标签和删除，版本冲突给出明确反馈。</p></article>
      <article><strong>失败可观察</strong><p>输入错误、未登录、跨用户和缓存边界都有独立验证。</p></article></div>
  </section>;
}
